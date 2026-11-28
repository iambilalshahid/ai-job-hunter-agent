import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import pino from "pino";
import pretty from "pino-pretty";
import { env } from "../config/env";

// Dev: coloured, readable lines in the terminal.
// Prod (VPS): JSON lines to stdout and to LOG_FILE, so errors can be grepped by service.
function createRootLogger() {
  const options: pino.LoggerOptions = {
    level: env.LOG_LEVEL,
    base: undefined, // drop pid/hostname noise
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: ["req.headers.authorization", "*.password", "*.apiKey", "*.token"],
      censor: "[redacted]",
    },
  };

  if (env.NODE_ENV !== "production") {
    return pino(
      options,
      pretty({ colorize: true, translateTime: "SYS:HH:MM:ss", ignore: "service", messageFormat: "[{service}] {msg}" }),
    );
  }

  mkdirSync(dirname(env.LOG_FILE), { recursive: true });
  return pino(
    options,
    pino.multistream([{ stream: process.stdout }, { stream: pino.destination({ dest: env.LOG_FILE, sync: false }) }]),
  );
}

export const logger = createRootLogger();

// One named logger per service, e.g. createLogger("whatsapp").error({ err }, "session dropped")
// Every line carries `service`, so you can see exactly which part failed or got blocked.
export function createLogger(service: string) {
  return logger.child({ service });
}
