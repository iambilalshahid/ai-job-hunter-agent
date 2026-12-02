import { z } from "zod";
import { normalizeSkills } from "../skill-extractor";
import type { ProfilePreferencesDTO } from "../profile.service";
import { generateStructuredJson } from "./geminiClient";
import {
  computeWeightedScore,
  evaluateLocationMatch,
  evaluateSkillMatch,
  expandAndNormalizeSkills,
} from "./jobAgent";

export const parsedJobSchema = z.object({
  isJobPosting: z.boolean(),
  title: z.string().nullable(),
  companyName: z.string().nullable(),
  location: z.string().nullable(),
  locationCity: z.string().nullable(),
  workMode: z.enum(["REMOTE", "HYBRID", "ONSITE", "UNKNOWN"]),
  experienceMin: z.number().int().nullable(),
  experienceMax: z.number().int().nullable(),
  requiredSkills: z.array(z.string()),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  skillMatchScore: z.number().int().min(0).max(100),
  locationMatchPassed: z.boolean(),
  locationMatchReason: z.string(),
  overallScore: z.number().int().min(0).max(100),
  scoreReasoning: z.string(),
  applyEmail: z.string().email().nullable(),
  applyChannel: z.enum(["EMAIL", "FORM_LINK", "LINKEDIN", "URL", "WHATSAPP", "UNKNOWN"]),
  applyUrl: z.string().nullable(),
  scamRiskScore: z.number().int().min(0).max(100),
  scamFlags: z.array(z.string()),
  tailoredEmailSubject: z.string().nullable(),
  tailoredEmailBody: z.string().nullable(),
});

export type ParsedJobResult = z.infer<typeof parsedJobSchema> & {
  isSuspectedScam: boolean;
};

const JOB_SYSTEM_PROMPT = `You are an expert technical recruiter, Pakistan job-market analyst, and anti-scam detector.
Analyze the job posting (text and/or flyer image) against the candidate's profile and location preferences.
First determine if this is actually a job posting ("isJobPosting": true) or random WhatsApp chatter/greetings/promotions ("isJobPosting": false).
Return ONLY valid JSON with these exact keys:
{
  "isJobPosting": boolean,
  "title": string | null,
  "companyName": string | null,
  "location": string | null,
  "locationCity": string | null (normalized city name e.g. "Lahore", "Karachi", "Islamabad", or null),
  "workMode": "REMOTE" | "HYBRID" | "ONSITE" | "UNKNOWN",
  "experienceMin": number | null,
  "experienceMax": number | null,
  "requiredSkills": string[],
  "matchedSkills": string[],
  "missingSkills": string[],
  "skillMatchScore": number (0-100),
  "locationMatchPassed": boolean,
  "locationMatchReason": string,
  "overallScore": number (0-100),
  "scoreReasoning": string (concise: "<score>% — <matched> matched, <missing> missing; <location/exp note>"),
  "applyEmail": string | null (valid email if present, else null),
  "applyChannel": "EMAIL" | "FORM_LINK" | "LINKEDIN" | "URL" | "WHATSAPP" | "UNKNOWN",
  "applyUrl": string | null,
  "scamRiskScore": number (0-100, >=60 if suspicious: upfront fee, unrealistic salary, vague MLM/crypto, personal WhatsApp-only payment, etc.),
  "scamFlags": string[],
  "tailoredEmailSubject": string | null (concise tailored subject if overallScore >= 60, scamRiskScore < 60, and applyEmail exists; else null),
  "tailoredEmailBody": string | null (concise, professional 2-paragraph application body if overallScore >= 60, scamRiskScore < 60, and applyEmail exists; else null)
}`;

function sanitizeText(text: string): string {
  return text
    .replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ParseJobInput {
  rawText: string;
  imageBase64?: string;
  imageMimeType?: string;
  profile: ProfilePreferencesDTO;
}

/**
 * Unified multimodal Gemini job parser: extracts fields, evaluates Pakistan multi-city/remote
 * preferences, detects scams, and drafts tailored application emails.
 * Returns null if AGENT_API_KEY is not configured.
 */
export async function parseJobWithGemini(
  input: ParseJobInput,
): Promise<ParsedJobResult | null> {
  const { rawText, imageBase64, imageMimeType, profile } = input;

  const skillsText = profile.extractedSkills.length
    ? profile.extractedSkills.join(", ")
    : "Unavailable (score based on posting only)";

  const locationPrefs = [
    `Base City: ${profile.baseCity}`,
    `Preferred Cities: ${profile.preferredCities.join(", ") || "None"}`,
    `Open to Anywhere in Pakistan: ${profile.openToAnywhereInPakistan}`,
    `Open to Remote: ${profile.openToRemote}`,
  ].join(" | ");

  const prompt = [
    `Candidate Skills: ${skillsText}`,
    profile.primaryRole ? `Primary Role: ${profile.primaryRole}` : null,
    profile.yearsOfExperience !== null ? `Years of Experience: ${profile.yearsOfExperience}` : null,
    `Location Preferences: ${locationPrefs}`,
    "",
    `Job Posting Text:\n${rawText}`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const parsed = await generateStructuredJson({
    systemInstruction: JOB_SYSTEM_PROMPT,
    prompt,
    schema: parsedJobSchema,
    inlineData:
      imageBase64 && imageMimeType
        ? { data: imageBase64, mimeType: imageMimeType }
        : undefined,
  });

  if (!parsed) return null;

  const isSuspectedScam = parsed.scamRiskScore >= 60;
  const requiredSkills =
    profile.skillMatchStrictness === "STRICT"
      ? normalizeSkills(parsed.requiredSkills)
      : expandAndNormalizeSkills(normalizeSkills(parsed.requiredSkills));

  const skillEval = evaluateSkillMatch(
    requiredSkills,
    profile.extractedSkills,
    profile.skillMatchStrictness,
  );
  const skillMatchScore =
    requiredSkills.length > 0 ? skillEval.skillMatchScore : parsed.skillMatchScore;

  const locEval = evaluateLocationMatch(parsed.workMode, parsed.locationCity, profile);
  const overallScore = computeWeightedScore(skillMatchScore, locEval.score, parsed.overallScore);

  const scoreReasoning = !profile.extractedSkills.length
    ? "Resume skills unavailable; score based on posting only"
    : sanitizeText(
        `${overallScore}% — ${skillEval.matchedSkills.join("/") || "none"} matched, ${skillEval.missingSkills.join("/") || "none"} missing; ${locEval.reason}`,
      );

  return {
    ...parsed,
    requiredSkills,
    matchedSkills: skillEval.matchedSkills,
    missingSkills: skillEval.missingSkills,
    skillMatchScore,
    locationMatchPassed: locEval.passed,
    locationMatchReason: locEval.reason,
    overallScore,
    scoreReasoning,
    isSuspectedScam,
    tailoredEmailSubject: isSuspectedScam ? null : parsed.tailoredEmailSubject,
    tailoredEmailBody: isSuspectedScam ? null : parsed.tailoredEmailBody,
  };
}
