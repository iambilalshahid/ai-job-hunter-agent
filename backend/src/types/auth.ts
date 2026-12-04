/** Minimal user shape safe to send to the browser (never the password hash). */
export type AuthUser = {
  id: number;
  username: string;
  /** null for accounts created before email was collected at sign-up (QA-039). */
  email: string | null;
};

/** GET /api/auth/me response. */
export type MeResponse = { user: AuthUser };

/** POST /api/auth/register and POST /api/auth/login response. */
export type AuthSessionResponse = {
  user: AuthUser;
  expiresAt: string;
};
