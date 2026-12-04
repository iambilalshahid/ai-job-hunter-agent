// Worker env reads live here only; names are unchanged from the original entrypoint.
export const INGEST_URL = process.env.INGEST_URL ?? "http://localhost:4000/api/jobs/ingest";
export const INGEST_API_KEY = process.env.INGEST_API_KEY ?? "";
export const WORKER_PORT = Number(process.env.WORKER_PORT ?? 4001);
// QA-046: the control API exposes the login QR and /logout, so it listens on loopback only by default.
export const WORKER_HOST = process.env.WORKER_HOST?.trim() || "127.0.0.1";
// Browser origins allowed to call the control API (comma list). Any other Origin gets 403.
export const WORKER_CORS_ORIGINS = (process.env.WORKER_CORS_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);
export const JIDS_FILE = "./selected_jids.json";
export const FORWARD_STATE_FILE = process.env.FORWARD_STATE_FILE ?? "./forwarded_messages.json";
export const TARGET_JIDS = process.env.TARGET_JIDS ?? "";
