import { z } from "zod";
import { HttpError } from "../middlewares/error-handler";

export type ValidationIssue = { path: string; message: string };

/**
 * Single parse boundary for route payloads. A failed parse becomes a 400
 * HttpError: `error` stays a string (route message + the first Zod issue) and
 * every issue is added as `issues: [{ path, message }]` (additive field).
 */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown, message: string): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const issues: ValidationIssue[] = result.error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
  const first = issues[0];
  const detail = first ? (first.path ? `${first.path} — ${first.message}` : first.message) : "";
  throw new HttpError(400, detail ? `${message}: ${detail}` : message, undefined, { issues });
}
