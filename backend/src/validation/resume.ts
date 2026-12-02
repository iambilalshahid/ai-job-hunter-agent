import { z } from "zod";

/** Body of POST /api/resume (base64 JSON, no Multer/streaming). */
export const resumeUploadSchema = z.object({
  filename: z.string().min(1),
  contentBase64: z.string().min(1),
});

/** Body of PATCH /api/resume/:id/skills */
export const updateResumeSkillsSchema = z.object({
  skills: z
    .array(z.string().max(80))
    .max(50),
});

