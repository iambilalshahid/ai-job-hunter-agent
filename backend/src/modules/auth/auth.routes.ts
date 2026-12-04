import { Router } from "express";
import { clearSessionCookie, sessionCookie } from "../../lib/cookies";
import { requireAuth } from "../../middlewares/require-auth";
import { changePassword, isSignupOpen, loginUser, logoutSession, registerUser } from "../../services/auth.service";
import { parseOrThrow } from "../../validation";
import { changePasswordSchema, loginSchema, registerSchema } from "../../validation";

export const authRouter = Router();

// Public: the login page uses this to show/hide the register link without guessing.
authRouter.get("/config", async (_req, res, next) => {
  try {
    res.json({ signupOpen: await isSignupOpen() });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const input = parseOrThrow(registerSchema, req.body, "Invalid registration payload");
    const user = await registerUser(input, { ip: req.ip });
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const input = parseOrThrow(loginSchema, req.body, "Invalid login payload");
    const result = await loginUser(input, { ip: req.ip, userAgent: req.header("user-agent") });
    res.setHeader("Set-Cookie", sessionCookie(result.token, result.expiresAt));
    res.json({ user: result.user, expiresAt: result.expiresAt.toISOString() });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    await logoutSession(req.sessionId);
    res.setHeader("Set-Cookie", clearSessionCookie());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

authRouter.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const input = parseOrThrow(changePasswordSchema, req.body, "Invalid password payload");
    await changePassword(req.user.id, req.sessionId, input);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
