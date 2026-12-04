import { createApp } from "./app";
import { env } from "./config/env";
import { createLogger } from "./lib/logger";
import { purgeExpiredSessions } from "./services/auth.service";

const log = createLogger("server");

const server = createApp().listen(env.PORT, () => {
  log.info(`Backend running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

// QA-062: hourly purge of expired sessions; unref so it never delays shutdown.
const SESSION_PURGE_INTERVAL_MS = 60 * 60 * 1000;
setInterval(() => {
  purgeExpiredSessions()
    .then((count) => {
      if (count > 0) log.info({ count }, "purged expired sessions");
    })
    .catch((err) => log.warn({ err }, "expired session purge failed"));
}, SESSION_PURGE_INTERVAL_MS).unref();

function shutdown(signal: string) {
  log.info(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

// A crash in any service (scraper, WhatsApp, mailer) gets logged with its stack instead of dying silently.
process.on("unhandledRejection", (err) => log.error({ err }, "unhandled promise rejection"));
process.on("uncaughtException", (err) => {
  log.fatal({ err }, "uncaught exception");
  process.exit(1);
});
