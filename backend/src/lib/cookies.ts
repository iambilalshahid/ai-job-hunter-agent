import { env } from "../config/env";

export const SESSION_COOKIE = "sid";

type CookieOptions = {
  maxAgeSeconds?: number;
  expires?: Date;
};

/** Parses a Cookie header without pulling in cookie-parser. */
export function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    if (!name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      cookies[name] = decodeURIComponent(raw);
    } catch {
      cookies[name] = raw;
    }
  }
  return cookies;
}

function serialize(name: string, value: string, options: CookieOptions = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly"];

  // SameSite=None requires Secure, which needs HTTPS. Only do it when asked.
  parts.push(`SameSite=${env.COOKIE_SECURE ? "None" : "Lax"}`);
  if (env.COOKIE_SECURE) parts.push("Secure");
  if (options.maxAgeSeconds !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`);
  if (options.expires) parts.push(`Expires=${options.expires.toUTCString()}`);

  return parts.join("; ");
}

export function sessionCookie(token: string, expiresAt: Date): string {
  const maxAgeSeconds = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
  return serialize(SESSION_COOKIE, token, { maxAgeSeconds, expires: expiresAt });
}

export function clearSessionCookie(): string {
  return serialize(SESSION_COOKIE, "", { maxAgeSeconds: 0, expires: new Date(0) });
}

export function readSessionToken(header: string | undefined): string | undefined {
  return parseCookies(header)[SESSION_COOKIE];
}
