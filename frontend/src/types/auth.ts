/** Minimal user shape returned by the auth endpoints (never the password hash). */
export interface AuthUser {
  id: number;
  username: string;
  /** null for accounts created before sign-up collected an email. */
  email: string | null;
}

/** GET /api/auth/config */
export interface AuthConfig {
  signupOpen: boolean;
}

/** POST /api/auth/login and POST /api/auth/register */
export interface AuthSessionResponse {
  user: AuthUser;
  expiresAt: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}
