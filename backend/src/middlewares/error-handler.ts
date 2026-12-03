import type { ErrorRequestHandler, RequestHandler } from "express";
import { env } from "../config/env";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly headers?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const status = err instanceof HttpError ? err.status : 500;
  // req.log comes from pino-http, so the error line carries the request id and service.
  if (status >= 500) req.log.error({ err }, "unhandled error");

  if (err instanceof HttpError && err.headers) {
    for (const [name, value] of Object.entries(err.headers)) res.setHeader(name, value);
  }

  res.status(status).json({
    error: status >= 500 && env.NODE_ENV === "production" ? "Internal server error" : err.message,
  });
};
