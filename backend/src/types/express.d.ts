import type { AuthUser } from "./auth";

// Added by middlewares/require-auth.ts after a valid `sid` session cookie.
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
    }
  }
}

export {};
