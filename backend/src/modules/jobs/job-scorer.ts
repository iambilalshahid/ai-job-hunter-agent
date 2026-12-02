import { parseJobWithGemini, type ParsedJobResult } from "../../services/ai/jobParser";
import type { ProfilePreferencesDTO } from "../../services/profile.service";

export type { ParsedJobResult };

/**
 * Scores and parses a job posting (text + optional VLM flyer) using Gemini.
 * Returns null when AGENT_API_KEY is not configured.
 */
export async function scoreJob(
  rawText: string,
  profile: ProfilePreferencesDTO,
  imageBase64?: string,
  imageMimeType?: string,
): Promise<ParsedJobResult | null> {
  return parseJobWithGemini({
    rawText,
    imageBase64,
    imageMimeType,
    profile,
  });
}
