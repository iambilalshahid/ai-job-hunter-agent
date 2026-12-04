import { z } from "zod";
import { JobStatus, type ScoredJobResult } from "../types";

/** QA-060 payload caps (a post is stored, LIKE-searched and sent to the AI). */
export const MAX_RAW_TEXT = 20_000;
export const MAX_SOURCE_FIELD = 200;
export const MAX_IMAGE_BASE64 = 8 * 1024 * 1024; // ~6 MB image; the JSON body limit is 10 MB
export const imageMimeTypeSchema = z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"], {
  error: "imageMimeType must be image/jpeg, image/png, image/webp or image/gif",
});
const rawTextSchema = z.string().max(MAX_RAW_TEXT, `rawText must be at most ${MAX_RAW_TEXT} characters`);
const sourceFieldSchema = z.string().max(MAX_SOURCE_FIELD, `must be at most ${MAX_SOURCE_FIELD} characters`);
const imageBase64Schema = z.string().max(MAX_IMAGE_BASE64, "imageBase64 is too large (max ~6 MB image)");

/** Numeric path id (:id, :jobId): digits only, 1..2^31-1 (SQLite INTEGER ids used by Prisma Int). */
export const idParamSchema = z
  .string()
  .regex(/^\d{1,10}$/, "Id must be a positive integer")
  .transform(Number)
  .refine((n) => n >= 1 && n <= 2_147_483_647, "Id is out of range");

/** GET /api/jobs query string. "ALL" (or no status) means no status filter. */
export const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  status: z
    .union([z.enum(JobStatus), z.literal("ALL")], {
      error: `status must be one of ALL, ${Object.values(JobStatus).join(", ")}`,
    })
    .optional()
    .transform((value) => (value === "ALL" ? undefined : value)),
  search: z.string().max(200).optional(),
  hideNoise: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value !== "false"),
});

/** POST /api/jobs/simulate body. Empty rawText falls back to a placeholder in the service. */
export const simulateJobSchema = z.object({
  rawText: rawTextSchema.optional(),
  imageBase64: imageBase64Schema.optional(),
  imageMimeType: imageMimeTypeSchema.optional(),
});

/** POST /api/jobs/ingest payload. Not strict: unknown keys are stripped as before. */
export const ingestSchema = z.object({
  source: z.enum(["WHATSAPP", "CAREER_PAGE", "EMAIL_ALERT"]),
  sourceRef: sourceFieldSchema.optional(),
  sourcePlatform: sourceFieldSchema.optional(),
  sourceSubType: sourceFieldSchema.optional(),
  sourceName: sourceFieldSchema.optional(),
  rawText: rawTextSchema.min(1),
  imageBase64: imageBase64Schema.optional(),
  imageMimeType: imageMimeTypeSchema.optional(),
});

/** Shape Groq is asked to return, validated before any DB write. */
export const scoredJobSchema = z.object({
  title: z.string().nullable(),
  companyName: z.string().nullable(),
  location: z.string().nullable(),
  experienceMin: z.number().int().nullable(),
  experienceMax: z.number().int().nullable(),
  skills: z.array(z.string()),
  applyEmail: z.string().email().nullable(),
  matchScore: z.number().int().min(0).max(100),
  matchReason: z.string(),
}) satisfies z.ZodType<ScoredJobResult>;
