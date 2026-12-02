import { randomUUID } from "node:crypto";
import { FunctionTool } from "@google/adk";
import { z } from "zod";
import { createLogger } from "../../lib/logger";
import { prisma } from "../../lib/prisma";
import { normalizeSkills } from "../skill-extractor";
import { generateStructuredJson } from "./geminiClient";

const log = createLogger("resume-agent");

export type ExtractionStage =
  | "PARSING_PDF"
  | "EXTRACTING_PROFILE"
  | "ENRICHING_COMPANIES"
  | "INFERRING_SKILLS"
  | "READY";

const STAGE_PROGRESS: Record<ExtractionStage, number> = {
  PARSING_PDF: 20,
  EXTRACTING_PROFILE: 45,
  ENRICHING_COMPANIES: 70,
  INFERRING_SKILLS: 90,
  READY: 100,
};

export function getStageProgress(stage: string | null | undefined, status: string): number {
  if (status === "READY") return 100;
  if (status === "FAILED") return 0;
  if (stage && stage in STAGE_PROGRESS) {
    return STAGE_PROGRESS[stage as ExtractionStage];
  }
  return 10;
}

const brandDomainSchema = z.object({
  domain: z.string().nullable(),
});

/**
 * Resolves a company's official domain via Gemini and returns a high-res favicon URL
 * without scraping LinkedIn. Falls back to clean initials metadata if unknown.
 */
export async function resolveCompanyBrand(companyName: string): Promise<{
  companyDomain: string | null;
  companyLogoUrl: string | null;
  initials: string;
}> {
  const initials = companyName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

  try {
    const res = await generateStructuredJson({
      systemInstruction:
        "Return ONLY JSON { \"domain\": string | null } with the official primary web domain (e.g. \"systemsltd.com\") for the given company name. Return null if unknown.",
      prompt: `Company: ${companyName}`,
      schema: brandDomainSchema,
    });
    const domain = res?.domain?.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").trim() || null;
    const companyLogoUrl = domain
      ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
      : null;
    return { companyDomain: domain, companyLogoUrl, initials };
  } catch {
    return { companyDomain: null, companyLogoUrl: null, initials };
  }
}

/** ADK FunctionTool wrapping resolveCompanyBrand for ResumeIntelligenceAgent. */
export const resolveCompanyBrandTool = new FunctionTool({
  name: "resolveCompanyBrandTool",
  description: "Resolves a company's official domain and high-res logo URL without scraping LinkedIn.",
  parameters: z.object({
    companyName: z.string().describe("Official company name"),
  }),
  execute: async ({ companyName }) => resolveCompanyBrand(companyName),
});

const fullProfileSchema = z.object({
  introSummary: z.string().nullable(),
  primaryRole: z.string().nullable(),
  yearsOfExperience: z.number().nullable(),
  detectedCity: z.string().nullable(),
  experiences: z.array(
    z.object({
      companyName: z.string(),
      role: z.string(),
      startDate: z.string().nullable(),
      endDate: z.string().nullable(),
      description: z.string(),
    }),
  ),
  projects: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      techStack: z.array(z.string()),
      url: z.string().nullable().optional(),
    }),
  ),
  certificates: z.array(
    z.object({
      title: z.string(),
      issuer: z.string(),
      year: z.string().nullable(),
    }),
  ),
  milestones: z.array(
    z.object({
      title: z.string(),
      date: z.string().nullable(),
      detail: z.string(),
    }),
  ),
  confirmedSkills: z.array(z.string()),
  suggestedSkills: z.array(z.string()),
});

const PROFILE_SYSTEM_PROMPT = `You are ResumeIntelligenceAgent, an expert technical resume parser.
Extract complete structured intelligence from the attached PDF resume.
Return ONLY valid JSON with these exact keys:
{
  "introSummary": string | null,
  "primaryRole": string | null,
  "yearsOfExperience": number | null,
  "detectedCity": string | null,
  "experiences": [{ "companyName": string, "role": string, "startDate": string | null, "endDate": string | null, "description": string }],
  "projects": [{ "name": string, "description": string, "techStack": string[], "url": string | null }],
  "certificates": [{ "title": string, "issuer": string, "year": string | null }],
  "milestones": [{ "title": string, "date": string | null, "detail": string }],
  "confirmedSkills": string[] (explicitly listed on CV),
  "suggestedSkills": string[] (inferred from projects/experience, not already in confirmedSkills)
}`;

async function updateProfileStage(
  profileId: number,
  extractionStatus: "PENDING" | "PROCESSING" | "READY" | "FAILED",
  extractionStage: ExtractionStage | null,
) {
  await prisma.userProfile.update({
    where: { id: profileId },
    data: { extractionStatus, extractionStage },
  });
}

/**
 * Runs the 5-stage async ResumeIntelligenceAgent pipeline and updates UserProfile progressively.
 */
export async function runResumeIntelligenceAgent(
  profileId: number,
  contentBase64: string,
  fallbackSkills: string[],
): Promise<void> {
  try {
    await updateProfileStage(profileId, "PROCESSING", "PARSING_PDF");

    await updateProfileStage(profileId, "PROCESSING", "EXTRACTING_PROFILE");
    const extracted = await generateStructuredJson({
      systemInstruction: PROFILE_SYSTEM_PROMPT,
      prompt: "Extract structured profile, experiences, projects, certificates, milestones, and skills.",
      schema: fullProfileSchema,
      inlineData: { data: contentBase64, mimeType: "application/pdf" },
    });

    if (!extracted) {
      // AGENT_API_KEY not configured: store fallback skills and mark READY.
      await prisma.userProfile.update({
        where: { id: profileId },
        data: {
          extractionStatus: "READY",
          extractionStage: "READY",
          extractedSkillsJson: JSON.stringify(fallbackSkills),
          confirmedSkillsJson: JSON.stringify(fallbackSkills),
        },
      });
      return;
    }

    await updateProfileStage(profileId, "PROCESSING", "ENRICHING_COMPANIES");
    const enrichedExperiences = await Promise.all(
      extracted.experiences.map(async (exp) => {
        const brand = await resolveCompanyBrand(exp.companyName);
        return {
          id: randomUUID().slice(0, 8),
          ...exp,
          companyDomain: brand.companyDomain,
          companyLogoUrl: brand.companyLogoUrl,
        };
      }),
    );

    await updateProfileStage(profileId, "PROCESSING", "INFERRING_SKILLS");
    const confirmedSkills = normalizeSkills(extracted.confirmedSkills);
    const confirmedSet = new Set(confirmedSkills.map((s) => s.toLowerCase()));
    const suggestedSkills = normalizeSkills(extracted.suggestedSkills).filter(
      (s) => !confirmedSet.has(s.toLowerCase()),
    );

    const projects = extracted.projects.map((p) => ({ id: randomUUID().slice(0, 8), ...p }));
    const certificates = extracted.certificates.map((c) => ({ id: randomUUID().slice(0, 8), ...c }));
    const milestones = extracted.milestones.map((m) => ({ id: randomUUID().slice(0, 8), ...m }));

    await prisma.userProfile.update({
      where: { id: profileId },
      data: {
        extractionStatus: "READY",
        extractionStage: "READY",
        introSummary: extracted.introSummary,
        resumeSummary: extracted.introSummary,
        primaryRole: extracted.primaryRole,
        yearsOfExperience: extracted.yearsOfExperience,
        ...(extracted.detectedCity ? { baseCity: extracted.detectedCity } : {}),
        experiencesJson: JSON.stringify(enrichedExperiences),
        projectsJson: JSON.stringify(projects),
        certificatesJson: JSON.stringify(certificates),
        milestonesJson: JSON.stringify(milestones),
        confirmedSkillsJson: JSON.stringify(confirmedSkills),
        suggestedSkillsJson: JSON.stringify(suggestedSkills),
        extractedSkillsJson: JSON.stringify(confirmedSkills),
      },
    });
  } catch (err) {
    log.error({ err, profileId }, "ResumeIntelligenceAgent failed");
    await updateProfileStage(profileId, "FAILED", null);
  }
}
