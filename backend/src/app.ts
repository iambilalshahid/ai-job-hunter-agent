import express from "express";
import { pinoHttp } from "pino-http";
import { env } from "./config/env";
import { createLogger } from "./lib/logger";
import { errorHandler, notFound } from "./middlewares/error-handler";
import { healthRouter } from "./modules/health/health.routes";
import { jobsRouter } from "./modules/jobs/jobs.routes";
import { applicationsRouter } from "./modules/applications/applications.routes";
import { resumeRouter } from "./modules/resume/resume.routes";
import { profileRouter } from "./modules/profile/profile.routes";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(
    pinoHttp({
      logger: createLogger("http"),
      autoLogging: { ignore: (req) => req.url === "/api/health" },
      // Keep request lines short: no headers, just what you need to trace a call.
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
    }),
  );
  app.use(express.json({ limit: "10mb" }));

  // Frontend (Vercel) calls this API from another origin.
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", env.CORS_ORIGIN);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use("/api/health", healthRouter);
  app.use("/api/jobs", jobsRouter);
  app.use("/api/applications", applicationsRouter);
  app.use("/api/resume", resumeRouter);
  app.use("/api/profile", profileRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
