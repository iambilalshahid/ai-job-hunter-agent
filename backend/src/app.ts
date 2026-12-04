import express from "express";
import { pinoHttp } from "pino-http";
import { env } from "./config/env";
import { createLogger } from "./lib/logger";
import { errorHandler, notFound } from "./middlewares/error-handler";
import { healthRouter } from "./modules/health/health.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { jobsRouter } from "./modules/jobs/jobs.routes";
import { applicationsRouter } from "./modules/applications/applications.routes";
import { resumeRouter } from "./modules/resume/resume.routes";
import { profileRouter } from "./modules/profile/profile.routes";
import { requireAuth } from "./middlewares/require-auth";
import { cors, originCheck } from "./middlewares/cors";
import { docsRouter } from "./modules/docs/docs.routes";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // QA-051: behind a proxy every client would share the proxy IP (and lock each other out).
  app.set("trust proxy", env.TRUST_PROXY);
  // QA-062: baseline security headers on every response (no new dependency).
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    next();
  });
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
  // CORS + Origin check run before body parsing, so refused writes never get parsed and
  // body-parser errors (400/413) still carry the CORS headers the dashboard needs.
  app.use(cors);
  app.use(originCheck);
  app.use(express.json({ limit: "10mb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  if (env.API_DOCS_ENABLED ?? env.NODE_ENV !== "production") {
    app.use("/api/docs", docsRouter); // Swagger UI for the frontend team
  }
  // /api/jobs keeps POST /ingest public (worker uses x-api-key); the router
  // itself applies requireAuth to every other route.
  app.use("/api/jobs", jobsRouter);
  app.use("/api/applications", requireAuth, applicationsRouter);
  app.use("/api/resume", requireAuth, resumeRouter);
  app.use("/api/profile", requireAuth, profileRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
