import type { ErrorRequestHandler, RequestHandler } from "express";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly headers?: Record<string, string>,
    /** Optional additive fields merged into the JSON body next to `error` (e.g. Zod `issues`). */
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * body-parser (express.json) rejects with an error carrying `type` and `status`
 * (e.g. entity.parse.failed → 400, entity.too.large → 413). Map those to a
 * client error instead of a 500.
 */
function bodyParserError(err: unknown): { status: number; message: string } | null {
  if (!err || typeof err !== "object") return null;
  const e = err as { type?: unknown; status?: unknown; statusCode?: unknown; expose?: unknown; message?: unknown };
  if (e.type === "entity.parse.failed") return { status: 400, message: "Malformed JSON body" };
  if (e.type === "entity.too.large") return { status: 413, message: "Request body too large" };
  const status = typeof e.status === "number" ? e.status : typeof e.statusCode === "number" ? e.statusCode : undefined;
  if (status !== undefined && status >= 400 && status < 500) {
    // http-errors marks client-safe messages with expose=true.
    const message = e.expose === true && typeof e.message === "string" ? e.message : "Bad request";
    return { status, message };
  }
  return null;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    // HttpError messages are written for the client on purpose (incl. 502/503).
    if (err.status >= 500) req.log.error({ err }, "request failed");
    if (err.headers) {
      for (const [name, value] of Object.entries(err.headers)) res.setHeader(name, value);
    }
    res.status(err.status).json({ error: err.message, ...err.details });
    return;
  }

  const clientError = bodyParserError(err);
  if (clientError) {
    res.status(clientError.status).json({ error: clientError.message });
    return;
  }

  // Unknown error: never leak raw messages (Prisma code frames, file paths) to the
  // client in any environment. The full error is logged with the request id.
  req.log.error({ err }, "unhandled error");
  res.status(500).json({ error: "Internal server error", requestId: req.id });
};
