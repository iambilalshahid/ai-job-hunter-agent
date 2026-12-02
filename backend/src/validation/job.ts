import { z } from "zod";
import type { ScoredJobResult } from "../types";

/** POST /api/jobs/ingest payload. */
export const ingestSchema = z.object({
  source: z.enum(["WHATSAPP", "CAREER_PAGE", "EMAIL_ALERT"]),
  sourceRef: z.string().optional(),
  sourcePlatform: z.string().optional(),
  sourceSubType: z.string().optional(),
  sourceName: z.string().optional(),
  rawText: z.string().min(1),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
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
