import { z } from "zod";

// Bun loads .env automatically. Validate once at startup so a bad config fails fast.
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  LOG_FILE: z.string().default("logs/app.log"),
  DATABASE_URL: z
    .string()
    .refine(
      (val) => val.startsWith("file:") || val.startsWith("libsql://") || val.startsWith("https://"),
      "DATABASE_URL must start with file:, libsql://, or https://",
    )
    .default("file:./data/app.db"),
  TURSO_AUTH_TOKEN: z.string().optional(),
  INGEST_API_KEY: z.string().optional(), // legacy single-user key; /api/jobs/ingest now takes personal keys
  // Secret used to derive each account's personal ingest key (HMAC). Changing it invalidates every key.
  INGEST_KEY_SECRET: z.string().min(32, "INGEST_KEY_SECRET must be at least 32 characters").optional(),
  // Swagger UI at /api/docs. Defaults to on outside production.
  API_DOCS_ENABLED: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  AGENT_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.8-flash"),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM: z.string().default("onboarding@resend.dev"),
  // Resend send endpoint. Only override to point at a local stub for QA.
  RESEND_API_URL: z.string().url().default("https://api.resend.com/emails"),
  CLOUDINARY_URL: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  // Auth: server-side cookie sessions. 7 days by default.
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  // Anyone can create an account (each sees only their own data). Set "false" to allow only the first account.
  AUTH_ALLOW_SIGNUP: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),
  // Express "trust proxy" (QA-051). Behind Render/Vercel/nginx set the number of proxy hops
  // (usually 1) so req.ip is the real client IP for rate limits. "true" trusts every
  // X-Forwarded-For entry (spoofable) — prefer a hop count. Default false (direct connections).
  TRUST_PROXY: z
    .string()
    .default("false")
    .transform((value): boolean | number | string => {
      const v = value.trim();
      if (v === "false" || v === "") return false;
      if (v === "true") return true;
      if (/^\d+$/.test(v)) return Number(v);
      return v; // e.g. "loopback" or a comma-separated subnet list
    }),
  // Set true in production (HTTPS) so the cookie is SameSite=None; Secure.
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
