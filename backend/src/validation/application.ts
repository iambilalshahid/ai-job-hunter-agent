import { z } from "zod";

/** :jobId path parameter of POST /api/applications/:jobId/send. */
export const sendJobIdSchema = z.coerce.number().int().positive();

/** Body of POST /api/applications/:jobId/send. */
export const sendApplicationSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});
