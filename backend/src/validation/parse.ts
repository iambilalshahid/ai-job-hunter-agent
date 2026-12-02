import type { z } from "zod";
import { HttpError } from "../middlewares/error-handler";

/**
 * Single parse boundary for route payloads. The schema.parse failure is turned
 * into a 400 HttpError with the route's original message so errorHandler keeps
 * formatting every error the same way.
 */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown, message: string): z.output<S> {
  try {
    return schema.parse(input);
  } catch {
    throw new HttpError(400, message);
  }
}
