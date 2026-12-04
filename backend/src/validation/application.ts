import { z } from "zod";
import { idParamSchema } from "./job";

/** :jobId path parameter of POST /api/applications/:jobId/send. */
export const sendJobIdSchema = idParamSchema;

/** Body of POST /api/applications/:jobId/send. */
export const sendApplicationSchema = z.object({
  subject: z.string().min(1).max(300, "subject must be at most 300 characters"),
  body: z.string().min(1).max(20_000, "body must be at most 20000 characters"),
});
