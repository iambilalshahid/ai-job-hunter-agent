import { createHash, randomBytes } from "node:crypto";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { createFixedWindowLimiter } from "../lib/rate-limit";
import { HttpError } from "../middlewares/error-handler";
import type { AuthUser } from "../types";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "../validation";

const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5; // per username + IP
const MAX_IP_FAILURES = 20; // per IP, any username (stops username spraying)
const REGISTER_WINDOW_MS = 60 * 60 * 1000;
const MAX_REGISTRATIONS = 5; // sign-up attempts per IP per hour (each costs an argon2 hash)
const SESSION_TTL_MS = env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

// In-memory, single-process limits (lib/rate-limit sweeps expired buckets). Restarting the
// API clears them. req.ip is only the real client IP behind a proxy when TRUST_PROXY is set.
const loginFailures = createFixedWindowLimiter(MAX_FAILURES, FAILURE_WINDOW_MS);
const ipLoginFailures = createFixedWindowLimiter(MAX_IP_FAILURES, FAILURE_WINDOW_MS);
const registrations = createFixedWindowLimiter(MAX_REGISTRATIONS, REGISTER_WINDOW_MS);

/**
 * QA-050: argon2 verify must run even for unknown usernames, or response time reveals
 * which accounts exist. One dummy hash with the same parameters as real ones (Bun's
 * argon2id defaults, as used by registerUser) is created once at startup.
 */
const dummyPasswordHash = Bun.password.hash(randomBytes(32).toString("base64url"), { algorithm: "argon2id" });

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function toAuthUser(user: { id: number; username: string; email: string | null }): AuthUser {
  return { id: user.id, username: user.username, email: user.email };
}

function failureKey(username: string, ip: string | undefined): string {
  return `${normalizeUsername(username)}|${ip ?? "unknown"}`;
}

function ipKey(ip: string | undefined): string {
  return ip ?? "unknown";
}

function tooManyRequests(message: string, retryAfter: number): HttpError {
  return new HttpError(429, message, { "Retry-After": String(retryAfter) });
}

function assertLoginAllowed(key: string, ip: string): void {
  const retryAfter = loginFailures.retryAfter(key) ?? ipLoginFailures.retryAfter(ip);
  if (retryAfter !== null) throw tooManyRequests("Too many failed login attempts. Try again later.", retryAfter);
}

function recordLoginFailure(key: string, ip: string): void {
  loginFailures.hit(key);
  ipLoginFailures.hit(ip);
}

export async function registerUser(input: RegisterInput, context: { ip?: string } = {}): Promise<AuthUser> {
  const username = normalizeUsername(input.username);

  // QA-051: every sign-up attempt from one IP counts, before any DB or hashing work.
  const ip = ipKey(context.ip);
  const retryAfter = registrations.retryAfter(ip);
  if (retryAfter !== null) throw tooManyRequests("Too many sign-up attempts. Try again later.", retryAfter);
  registrations.hit(ip);

  const existingCount = await prisma.user.count();
  if (existingCount > 0 && !env.AUTH_ALLOW_SIGNUP) {
    throw new HttpError(403, "Registration closed");
  }

  const alreadyTaken = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (alreadyTaken) throw new HttpError(409, "Username already taken");

  // QA-039: one account per email (the schema already lowercased it).
  const emailTaken = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (emailTaken) throw new HttpError(409, "Email already registered");

  const passwordHash = await Bun.password.hash(input.password, { algorithm: "argon2id" });

  try {
    const created = await prisma.user.create({
      data: { username, email: input.email, passwordHash },
      select: { id: true, username: true, email: true },
    });
    return toAuthUser(created);
  } catch (err) {
    // Unique race: two registrations for the same name or email at the same time.
    if ((err as { code?: string }).code === "P2002") {
      const target = JSON.stringify((err as { meta?: unknown }).meta ?? "");
      throw new HttpError(409, target.includes("email") ? "Email already registered" : "Username already taken");
    }
    throw err;
  }
}

export async function loginUser(
  input: LoginInput,
  context: { ip?: string; userAgent?: string },
): Promise<{ token: string; expiresAt: Date; user: AuthUser }> {
  const username = normalizeUsername(input.username);
  const key = failureKey(username, context.ip);
  const ip = ipKey(context.ip);

  // Check before doing any hashing work so brute force stays cheap to refuse.
  assertLoginAllowed(key, ip);

  const user = await prisma.user.findUnique({ where: { username } });
  const passwordOk = user
    ? await Bun.password.verify(input.password, user.passwordHash)
    : await Bun.password.verify(input.password, await dummyPasswordHash).then(() => false);

  if (!user || !passwordOk) {
    recordLoginFailure(key, ip);
    // Generic message on purpose: never reveal whether the username exists.
    throw new HttpError(401, "Invalid username or password");
  }

  // Only the username+IP bucket: a login to an attacker's own account must not reset the IP bucket.
  loginFailures.clear(key);
  // QA-062: drop this user's expired sessions on every login (the periodic purge catches the rest).
  await prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } });

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      id: hashToken(token),
      userId: user.id,
      expiresAt,
      userAgent: context.userAgent?.slice(0, 512),
    },
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  return { token, expiresAt, user: toAuthUser(user) };
}

export async function getSessionUser(
  rawToken: string | undefined,
): Promise<{ user: AuthUser; sessionId: string } | null> {
  if (!rawToken) return null;

  const session = await prisma.session.findUnique({
    where: { id: hashToken(rawToken) },
    select: {
      id: true,
      expiresAt: true,
      user: { select: { id: true, username: true, email: true } },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  return { user: toAuthUser(session.user), sessionId: session.id };
}

/** True when /api/auth/register would accept a new account. */
export async function isSignupOpen(): Promise<boolean> {
  if (env.AUTH_ALLOW_SIGNUP) return true;
  return (await prisma.user.count()) === 0;
}

/** QA-062: expired Session rows were only removed when that exact cookie came back. */
export async function purgeExpiredSessions(): Promise<number> {
  const result = await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  return result.count;
}

export async function logoutSession(sessionId: string | undefined): Promise<void> {
  if (!sessionId) return;
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}

export async function changePassword(
  userId: number,
  currentSessionId: string | undefined,
  input: ChangePasswordInput,
): Promise<void> {
  if (input.newPassword === input.currentPassword) {
    throw new HttpError(400, "New password must be different from the current password");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new HttpError(401, "Authentication required");

  const passwordOk = await Bun.password.verify(input.currentPassword, user.passwordHash);
  if (!passwordOk) throw new HttpError(400, "Current password is incorrect");

  const passwordHash = await Bun.password.hash(input.newPassword, { algorithm: "argon2id" });

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  // Every other device is logged out; the browser that changed it stays in.
  await prisma.session.deleteMany({
    where: { userId: user.id, ...(currentSessionId ? { id: { not: currentSessionId } } : {}) },
  });
}
