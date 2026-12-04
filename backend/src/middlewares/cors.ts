import type { Request, RequestHandler } from "express";
import { env } from "../config/env";

/**
 * CORS_ORIGIN may be one origin (unchanged behaviour) or a comma-separated list, e.g.
 * the production dashboard plus preview deployments. Trailing slashes are ignored.
 */
export const allowedOrigins: readonly string[] = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOriginSet = new Set(allowedOrigins);

/** The API's own origin (Swagger UI at /api/docs calls the API same-origin). */
function ownOrigin(req: Request): string | undefined {
  const host = req.get("host");
  return host ? `${req.protocol}://${host}` : undefined;
}

function isAllowedOrigin(req: Request, origin: string): boolean {
  return allowedOriginSet.has(origin) || origin === ownOrigin(req);
}

/** Frontend (Vercel) calls this API from another origin with the session cookie. */
export const cors: RequestHandler = (req, res, next) => {
  const origin = req.header("origin");
  // Echo only an allowed origin; otherwise keep the first configured one (old single-value behaviour).
  res.setHeader(
    "Access-Control-Allow-Origin",
    origin && allowedOriginSet.has(origin) ? origin : (allowedOrigins[0] ?? "http://localhost:5173"),
  );
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-api-key");
  // Let the login page read Retry-After on a 429.
  res.setHeader("Access-Control-Expose-Headers", "Retry-After");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
};

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * QA-058: CSRF guard for cookie-authenticated writes. With COOKIE_SECURE the sid cookie is
 * SameSite=None, so a foreign page could fire simple (form / text/plain) POSTs that carry it.
 * A write whose Origin header is present and not allowed is refused before any route runs.
 * No Origin (curl, the WhatsApp worker, server-to-server) is allowed. POST /api/jobs/ingest is
 * exempt: it authenticates with x-api-key, not the cookie.
 */
export const originCheck: RequestHandler = (req, res, next) => {
  if (!WRITE_METHODS.has(req.method)) return next();
  if (req.method === "POST" && req.path === "/api/jobs/ingest") return next();
  const origin = req.header("origin");
  if (origin === undefined || isAllowedOrigin(req, origin)) return next();
  res.status(403).json({ error: "Cross-site request blocked" });
};
