import { createHash, randomBytes } from "node:crypto";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { HttpError } from "../middlewares/error-handler";
import type { AuthUser } from "../types";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "../validation";

const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const SESSION_TTL_MS = env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

type FailureBucket = { count: number; resetAt: number };

// In-memory is enough for a single-process dashboard: 5 failed logins per
// username+IP per 15 minutes. Restarting the API clears the counters.
const loginFailures = new Map<string, FailureBucket>();

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

function toAuthUser(user: { id: number; username: string }): AuthUser {
  return { id: user.id, username: user.username };
}

function failureKey(username: string, ip: string | undefined): string {
  return `${normalizeUsername(username)}|${ip ?? "unknown"}`;
}

function assertLoginAllowed(key: string): void {
  const bucket = loginFailures.get(key);
  if (!bucket) return;
  if (bucket.resetAt <= Date.now()) {
    loginFailures.delete(key);
    return;
  }
  if (bucket.count >= MAX_FAILURES) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - Date.now()) / 1000));
    throw new HttpError(429, "Too many failed login attempts. Try again later.", {
      "Retry-After": String(retryAfter),
    });
  }
}

function recordLoginFailure(key: string): void {
  const now = Date.now();
  const bucket = loginFailures.get(key);
  if (!bucket || bucket.resetAt <= now) {
    loginFailures.set(key, { count: 1, resetAt: now + FAILURE_WINDOW_MS });
    return;
  }
  bucket.count += 1;
}

function clearLoginFailures(key: string): void {
  loginFailures.delete(key);
}

export async function registerUser(input: RegisterInput): Promise<AuthUser> {
  const username = normalizeUsername(input.username);

  const existingCount = await prisma.user.count();
  if (existingCount > 0 && !env.AUTH_ALLOW_SIGNUP) {
    throw new HttpError(403, "Registration closed");
  }

  const alreadyTaken = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (alreadyTaken) throw new HttpError(409, "Username already taken");

  const passwordHash = await Bun.password.hash(input.password, { algorithm: "argon2id" });

  try {
    const created = await prisma.user.create({
      data: { username, passwordHash },
      select: { id: true, username: true },
    });
    return toAuthUser(created);
  } catch (err) {
    // Unique race: two registrations for the same name at the same time.
    if ((err as { code?: string }).code === "P2002") throw new HttpError(409, "Username already taken");
    throw err;
  }
}

export async function loginUser(
  input: LoginInput,
  context: { ip?: string; userAgent?: string },
): Promise<{ token: string; expiresAt: Date; user: AuthUser }> {
  const username = normalizeUsername(input.username);
  const key = failureKey(username, context.ip);

  // Check before doing any hashing work so brute force stays cheap to refuse.
  assertLoginAllowed(key);

  const user = await prisma.user.findUnique({ where: { username } });
  const passwordOk = user ? await Bun.password.verify(input.password, user.passwordHash) : false;

  if (!user || !passwordOk) {
    recordLoginFailure(key);
    // Generic message on purpose: never reveal whether the username exists.
    throw new HttpError(401, "Invalid username or password");
  }

  clearLoginFailures(key);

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
      user: { select: { id: true, username: true } },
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

export async function logoutSession(sessionId: string | undefined): Promise<void> {
  if (!sessionId) return;
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}

export async function changePassword(
  userId: number,
  currentSessionId: string | undefined,
  input: ChangePasswordInput,
): Promise<void> {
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
