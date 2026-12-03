import type { RequestHandler } from "express";
import { clearSessionCookie, readSessionToken } from "../lib/cookies";
import { HttpError } from "./error-handler";
import { getSessionUser } from "../services/auth.service";

/**
 * Reads the httpOnly `sid` cookie, resolves the server-side Session row and
 * attaches req.user. Missing, unknown or expired sessions get 401 (and an
 * expired cookie is cleared in the response).
 */
export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const token = readSessionToken(req.headers.cookie);
    const session = await getSessionUser(token);

    if (!session) {
      if (token) res.setHeader("Set-Cookie", clearSessionCookie());
      next(new HttpError(401, "Authentication required"));
      return;
    }

    req.user = session.user;
    req.sessionId = session.sessionId;
    next();
  } catch (err) {
    next(err);
  }
};
