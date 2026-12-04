import { z } from "zod";

/** Standard base64 (what the browser's btoa produces): A-Z a-z 0-9 + /, padded to a multiple of 4. */
export const base64Schema = z
  .string()
  .min(1, "contentBase64 is required")
  .regex(/^[A-Za-z0-9+/]+={0,2}$/, "contentBase64 must be valid base64")
  .refine((value) => value.length % 4 === 0, "contentBase64 must be valid base64");

/** Body of POST /api/resume (base64 JSON, no Multer/streaming). PDF/size checks live in the service. */
export const resumeUploadSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentBase64: base64Schema,
});

/** Body of POST /api/resume/:id/intro-video. */
export const introVideoUploadSchema = z.object({
  filename: z.string().trim().min(1).max(200).optional(),
  contentBase64: base64Schema,
});

/** Body of PATCH /api/resume/:id/skills */
export const updateResumeSkillsSchema = z.object({
  skills: z
    .array(z.string().max(80))
    .max(50),
});


/**
 * Body of PATCH /api/resume/:id/profile. Not strict: the frontend may also send
 * primaryRole / yearsOfExperience / skills, which are ignored (stripped) as before.
 */
export const updateResumeProfileSchema = z.object({
  introSummary: z.string().max(5_000, "introSummary must be at most 5000 characters").nullable().optional(),
  experiences: z.array(z.unknown()).max(100).optional(),
  projects: z.array(z.unknown()).max(100).optional(),
  certificates: z.array(z.unknown()).max(100).optional(),
  milestones: z.array(z.unknown()).max(100).optional(),
  confirmedSkills: z.array(z.string().max(80)).max(100).optional(),
  suggestedSkills: z.array(z.string().max(80)).max(100).optional(),
});

export type UpdateResumeProfileInput = z.infer<typeof updateResumeProfileSchema>;
