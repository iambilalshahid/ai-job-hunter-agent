// Worker env reads live here only; names are unchanged from the original entrypoint.
export const INGEST_URL = process.env.INGEST_URL ?? "http://localhost:4000/api/jobs/ingest";
export const INGEST_API_KEY = process.env.INGEST_API_KEY ?? "";
export const WORKER_PORT = Number(process.env.WORKER_PORT ?? 4001);
export const JIDS_FILE = "./selected_jids.json";
export const FORWARD_STATE_FILE = process.env.FORWARD_STATE_FILE ?? "./forwarded_messages.json";
export const TARGET_JIDS = process.env.TARGET_JIDS ?? "";
