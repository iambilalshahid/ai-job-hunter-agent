import { z } from "zod";
import { prisma } from "../lib/prisma";
import { normalizeSkills } from "./skill-extractor";
import { SOFT_LOCATION_REASON_PREFIX } from "./ai/jobAgent";

export const updatePreferencesSchema = z.object({
  extractedSkills: z.array(z.string().max(80)).max(50).optional(),
  baseCity: z.string().min(1).max(80).optional(),
  preferredCities: z.array(z.string().min(1).max(80)).max(30).optional(),
  openToAnywhereInPakistan: z.boolean().optional(),
  openToRemote: z.boolean().optional(),
  minMatchScore: z.coerce.number().int().min(25).max(95).optional(),
  skillMatchStrictness: z.enum(["FLEXIBLE", "BALANCED", "STRICT"]).optional(),
  locationStrictness: z.enum(["STRICT", "PREFER"]).optional(),
});

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;

export interface ProfilePreferencesDTO {
  extractedSkills: string[];
  yearsOfExperience: number | null;
  primaryRole: string | null;
  resumeSummary: string | null;
  baseCity: string;
  preferredCities: string[];
  openToAnywhereInPakistan: boolean;
  openToRemote: boolean;
  minMatchScore: number;
  skillMatchStrictness: "FLEXIBLE" | "BALANCED" | "STRICT";
  locationStrictness: "STRICT" | "PREFER";
}

function safeParseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Strict location result for a stored job. A job scored while PREFER was active stored
 * passed=true with the soft-penalty reason (jobAgent.evaluateLocationMatch), so that
 * reason also counts as a strict failure.
 */
function passesStrictLocation(job: { locationMatchPassed: boolean; locationMatchReason: string | null }): boolean {
  if (!job.locationMatchPassed) return false;
  return !(job.locationMatchReason ?? "").startsWith(SOFT_LOCATION_REASON_PREFIX);
}

/** One profile per account, created on first use. */
export async function getOrCreateUserProfile(userId: number) {
  const existing = await prisma.userProfile.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.userProfile.create({
    data: {
      userId,
      extractedSkillsJson: "[]",
      baseCity: "Lahore",
      preferredCitiesJson: JSON.stringify(["Lahore"]),
      openToAnywhereInPakistan: false,
      openToRemote: true,
    },
  });
}

export async function getProfilePreferences(userId: number): Promise<ProfilePreferencesDTO> {
  const profile = await getOrCreateUserProfile(userId);
  return {
    extractedSkills: safeParseStringArray(profile.extractedSkillsJson),
    yearsOfExperience: profile.yearsOfExperience,
    primaryRole: profile.primaryRole,
    resumeSummary: profile.resumeSummary,
    baseCity: profile.baseCity,
    preferredCities: safeParseStringArray(profile.preferredCitiesJson),
    openToAnywhereInPakistan: profile.openToAnywhereInPakistan,
    openToRemote: profile.openToRemote,
    minMatchScore: profile.minMatchScore,
    skillMatchStrictness: (profile.skillMatchStrictness as ProfilePreferencesDTO["skillMatchStrictness"]) || "BALANCED",
    locationStrictness: (profile.locationStrictness as ProfilePreferencesDTO["locationStrictness"]) || "STRICT",
  };
}

export async function updateProfilePreferences(
  userId: number,
  input: UpdatePreferencesInput,
): Promise<{ preferences: ProfilePreferencesDTO; reevaluatedCount: number }> {
  const existing = await getOrCreateUserProfile(userId);

  const updated = await prisma.userProfile.update({
    where: { id: existing.id },
    data: {
      ...(input.extractedSkills !== undefined
        ? { extractedSkillsJson: JSON.stringify(normalizeSkills(input.extractedSkills)) }
        : {}),
      ...(input.baseCity !== undefined ? { baseCity: input.baseCity.trim() } : {}),
      ...(input.preferredCities !== undefined
        ? {
            preferredCitiesJson: JSON.stringify(
              Array.from(new Set(input.preferredCities.map((c) => c.trim()).filter(Boolean))),
            ),
          }
        : {}),
      ...(input.openToAnywhereInPakistan !== undefined
        ? { openToAnywhereInPakistan: input.openToAnywhereInPakistan }
        : {}),
      ...(input.openToRemote !== undefined ? { openToRemote: input.openToRemote } : {}),
      ...(input.minMatchScore !== undefined ? { minMatchScore: input.minMatchScore } : {}),
      ...(input.skillMatchStrictness !== undefined
        ? { skillMatchStrictness: input.skillMatchStrictness }
        : {}),
      ...(input.locationStrictness !== undefined
        ? { locationStrictness: input.locationStrictness }
        : {}),
    },
  });

  const preferences: ProfilePreferencesDTO = {
    extractedSkills: safeParseStringArray(updated.extractedSkillsJson),
    yearsOfExperience: updated.yearsOfExperience,
    primaryRole: updated.primaryRole,
    resumeSummary: updated.resumeSummary,
    baseCity: updated.baseCity,
    preferredCities: safeParseStringArray(updated.preferredCitiesJson),
    openToAnywhereInPakistan: updated.openToAnywhereInPakistan,
    openToRemote: updated.openToRemote,
    minMatchScore: updated.minMatchScore,
    skillMatchStrictness: (updated.skillMatchStrictness as ProfilePreferencesDTO["skillMatchStrictness"]) || "BALANCED",
    locationStrictness: (updated.locationStrictness as ProfilePreferencesDTO["locationStrictness"]) || "STRICT",
  };

  // Zero-cost instant re-evaluation of non-applied, non-scam jobs using stored scores/location flags.
  const candidates = await prisma.job.findMany({
    where: {
      userId,
      isJobPosting: true,
      isSuspectedScam: false,
      status: { in: ["PENDING", "PENDING_LINK", "SKIPPED"] },
    },
    select: {
      id: true,
      status: true,
      overallScore: true,
      locationMatchPassed: true,
      locationMatchReason: true,
      applyChannel: true,
      applyEmail: true,
      applyUrl: true,
    },
  });

  let reevaluatedCount = 0;
  for (const job of candidates) {
    // QA-047: locationMatchPassed is the scorer's result and is never rewritten here; the
    // effective check is derived from it + the current strictness on every re-evaluation.
    const locationOk = preferences.locationStrictness === "PREFER" ? true : passesStrictLocation(job);
    const passes = locationOk && job.overallScore >= preferences.minMatchScore;

    let nextStatus = job.status;
    if (!passes) {
      nextStatus = "SKIPPED";
    } else if (job.applyChannel === "FORM_LINK" || job.applyChannel === "LINKEDIN" || (!job.applyEmail && job.applyUrl)) {
      nextStatus = "PENDING_LINK";
    } else if (job.applyEmail) {
      nextStatus = "PENDING";
    }

    if (nextStatus !== job.status) {
      await prisma.job.update({
        where: { id: job.id },
        data: { status: nextStatus },
      });
      reevaluatedCount++;
    }
  }

  return { preferences, reevaluatedCount };
}
