import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { normalizeSkills } from "../skill-extractor";
import { generateStructuredJson } from "./geminiClient";

export const parsedResumeSchema = z.object({
  skills: z.array(z.string()),
  yearsOfExperience: z.number().nullable(),
  primaryRole: z.string().nullable(),
  detectedCity: z.string().nullable(),
  summary: z.string().nullable(),
});

export type ParsedResumeResult = z.infer<typeof parsedResumeSchema>;

const RESUME_SYSTEM_PROMPT = `You are an expert technical resume parser.
Extract structured candidate profile data from the attached PDF resume.
Return ONLY valid JSON with these exact keys:
{
  "skills": string[] (concise normalized technical & domain skills, max 50),
  "yearsOfExperience": number | null (estimated total years of professional experience),
  "primaryRole": string | null (e.g. "Full-Stack Developer", "Backend Engineer"),
  "detectedCity": string | null (city if mentioned, e.g. "Lahore", "Karachi", "Islamabad"),
  "summary": string | null (2-3 sentence professional summary)
}`;

/**
 * Extracts structured skills, experience, role, city, and summary from a PDF resume via Gemini.
 * Returns null if AGENT_API_KEY is not configured.
 */
export async function parseResumeWithGemini(
  pdfBase64: string,
): Promise<ParsedResumeResult | null> {
  const result = await generateStructuredJson({
    systemInstruction: RESUME_SYSTEM_PROMPT,
    prompt: "Extract the candidate's skills, years of experience, primary role, city, and summary from this resume.",
    schema: parsedResumeSchema,
    inlineData: { data: pdfBase64, mimeType: "application/pdf" },
  });

  if (!result) return null;

  return {
    ...result,
    skills: normalizeSkills(result.skills),
  };
}

/**
 * Persists extracted resume profile fields to the given account's UserProfile.
 */
export async function syncResumeToUserProfile(userId: number, parsed: ParsedResumeResult): Promise<void> {
  const existing = await prisma.userProfile.findUnique({ where: { userId } });
  const skillsJson = JSON.stringify(normalizeSkills(parsed.skills));

  if (existing) {
    await prisma.userProfile.update({
      where: { id: existing.id },
      data: {
        extractedSkillsJson: skillsJson,
        yearsOfExperience: parsed.yearsOfExperience,
        primaryRole: parsed.primaryRole,
        resumeSummary: parsed.summary,
        ...(parsed.detectedCity ? { baseCity: parsed.detectedCity } : {}),
      },
    });
  } else {
    await prisma.userProfile.create({
      data: {
        userId,
        extractedSkillsJson: skillsJson,
        yearsOfExperience: parsed.yearsOfExperience,
        primaryRole: parsed.primaryRole,
        resumeSummary: parsed.summary,
        baseCity: parsed.detectedCity ?? "Lahore",
        preferredCitiesJson: JSON.stringify([parsed.detectedCity ?? "Lahore"]),
      },
    });
  }
}
