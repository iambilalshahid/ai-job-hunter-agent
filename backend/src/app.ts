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
import { docsRouter } from "./modules/docs/docs.routes";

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

  // Frontend (Vercel) calls this API from another origin with the session cookie.
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", env.CORS_ORIGIN);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-api-key");
    // Let the login page read Retry-After on a 429.
    res.setHeader("Access-Control-Expose-Headers", "Retry-After");
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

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
