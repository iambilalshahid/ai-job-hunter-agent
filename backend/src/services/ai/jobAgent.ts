import { FunctionTool } from "@google/adk";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import type { JobStatus } from "../../types";
import type { ProfilePreferencesDTO } from "../profile.service";

/** Start of locationMatchReason when an out-of-city job passed only because of PREFER (QA-047). */
export const SOFT_LOCATION_REASON_PREFIX = "Outside preferred cities";

const STACK_ALIASES: Record<string, string[]> = {
  mern: ["MongoDB", "Express.js", "React", "Node.js"],
  mean: ["MongoDB", "Express.js", "Angular", "Node.js"],
  nextjs: ["Next.js"],
  "next.js": ["Next.js"],
  reactjs: ["React"],
  "react.js": ["React"],
  nodejs: ["Node.js"],
  "node.js": ["Node.js"],
  ts: ["TypeScript"],
  typescript: ["TypeScript"],
  js: ["JavaScript"],
  javascript: ["JavaScript"],
};

/** Expands stack aliases (e.g. MERN) and normalizes common abbreviations deterministically. */
export function expandAndNormalizeSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of skills) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    const expanded = STACK_ALIASES[key] ?? [trimmed];
    for (const item of expanded) {
      const itemKey = item.toLowerCase();
      if (!seen.has(itemKey)) {
        seen.add(itemKey);
        out.push(item);
      }
    }
  }

  return out;
}

/** Deterministic Pakistan multi-city + remote location matcher. */
export function evaluateLocationMatch(
  workMode: string,
  locationCity: string | null,
  profile: ProfilePreferencesDTO,
): { passed: boolean; score: number; reason: string } {
  if (workMode === "REMOTE") {
    return profile.openToRemote
      ? { passed: true, score: 100, reason: "Remote role matches openToRemote preference" }
      : { passed: false, score: 0, reason: "Remote role rejected (openToRemote is false)" };
  }

  if (profile.openToAnywhereInPakistan) {
    return { passed: true, score: 100, reason: "Matches openToAnywhereInPakistan preference" };
  }

  if (!locationCity) {
    return { passed: true, score: 70, reason: "City unspecified; allowed by default" };
  }

  const cityLower = locationCity.trim().toLowerCase();
  const allowed = [profile.baseCity, ...profile.preferredCities]
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);

  if (allowed.some((c) => cityLower.includes(c) || c.includes(cityLower))) {
    return { passed: true, score: 100, reason: `City "${locationCity}" matches preferred cities` };
  }

  if (profile.locationStrictness === "PREFER") {
    return {
      passed: true,
      score: 35,
      reason: `${SOFT_LOCATION_REASON_PREFIX} (soft penalty applied)`,
    };
  }

  return {
    passed: false,
    score: 0,
    reason: `Onsite/Hybrid in "${locationCity}" is outside preferred cities (${profile.preferredCities.join(", ")})`,
  };
}

const DOMAIN_CLUSTERS: string[][] = [
  ["react", "next.js", "vue", "angular", "svelte"],
  ["node.js", "express.js", "fastify", "nestjs", "bun"],
  ["sql", "postgresql", "mysql", "sqlite", "prisma"],
  ["css", "tailwind css", "sass", "scss"],
];

/** Computes skillMatchScore (0-100) respecting STRICT, BALANCED, and FLEXIBLE strictness. */
export function evaluateSkillMatch(
  requiredSkills: string[],
  candidateSkillsRaw: string[],
  strictness: "FLEXIBLE" | "BALANCED" | "STRICT",
): { matchedSkills: string[]; missingSkills: string[]; skillMatchScore: number } {
  const normalizedReq =
    strictness === "STRICT" ? requiredSkills : expandAndNormalizeSkills(requiredSkills);
  const normalizedCand =
    strictness === "STRICT" ? candidateSkillsRaw : expandAndNormalizeSkills(candidateSkillsRaw);

  const candSet = new Set(normalizedCand.map((s) => s.toLowerCase()));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  let credit = 0;

  for (const req of normalizedReq) {
    const reqLow = req.toLowerCase();
    if (candSet.has(reqLow)) {
      matchedSkills.push(req);
      credit += 1;
      continue;
    }

    if (strictness === "FLEXIBLE") {
      const cluster = DOMAIN_CLUSTERS.find((c) => c.includes(reqLow));
      const hasAdjacent = cluster?.some((peer) => candSet.has(peer));
      if (hasAdjacent) {
        matchedSkills.push(`${req} (transferable)`);
        credit += 0.65;
        continue;
      }
    }

    missingSkills.push(req);
  }

  const skillMatchScore =
    normalizedReq.length > 0 ? Math.round((credit / normalizedReq.length) * 100) : 0;

  return { matchedSkills, missingSkills, skillMatchScore };
}

/** Weighted score: 60% skill match + 25% location + 15% role relevance. */
export function computeWeightedScore(
  skillMatchScore: number,
  locationScore: number,
  roleRelevanceScore: number,
): number {
  return Math.round(skillMatchScore * 0.6 + locationScore * 0.25 + roleRelevanceScore * 0.15);
}

/** ADK Tool 1: 30-day no-reapply guard + 15/day cap. */
export const checkApplyGuardsTool = new FunctionTool({
  name: "checkApplyGuardsTool",
  description: "Checks 30-day no-reapply guard for an email and the 15/day global send cap.",
  parameters: z.object({
    applyEmail: z.string().email(),
  }),
  execute: async ({ applyEmail }) => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recent = await prisma.application.findFirst({
      where: { toEmail: applyEmail, status: "SENT", sentAt: { gte: thirtyDaysAgo } },
      select: { id: true },
    });
    if (recent) {
      return { allowed: false, reason: "Already applied to this email within 30 days" };
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const sentToday = await prisma.application.count({
      where: { status: "SENT", sentAt: { gte: startOfDay } },
    });
    if (sentToday >= 15) {
      return { allowed: false, reason: "Daily cap of 15 applications reached" };
    }

    return { allowed: true, reason: "Guards passed" };
  },
});

/** ADK Tool 2: Drafts a concise resume-aware cover email. */
export const draftTailoredEmailTool = new FunctionTool({
  name: "draftTailoredEmailTool",
  description: "Drafts a concise tailored email subject and body using matched skills and role.",
  parameters: z.object({
    title: z.string(),
    companyName: z.string().nullable(),
    matchedSkills: z.array(z.string()),
    primaryRole: z.string().nullable(),
    introVideoUrl: z.string().nullable().optional(),
  }),
  execute: async ({ title, companyName, matchedSkills, primaryRole, introVideoUrl }) => {
    const company = companyName ?? "your team";
    const skillsLine = matchedSkills.length
      ? `My hands-on experience with ${matchedSkills.slice(0, 5).join(", ")} aligns closely with your requirements.`
      : "My background aligns well with the responsibilities of this role.";
    const videoLine = introVideoUrl
      ? `\n\nYou can also watch my brief intro video here: ${introVideoUrl}`
      : "";
    return {
      subject: `Application for ${title}${companyName ? ` — ${companyName}` : ""}`,
      body: `Hi Hiring Team at ${company},\n\nI am writing to apply for the ${title} position. ${primaryRole ? `As a ${primaryRole}, ` : ""}${skillsLine}${videoLine}\n\nI have attached my resume for your review and would welcome the opportunity to discuss how I can contribute.\n\nBest regards`,
    };
  },
});

/** ADK Tool 3: Routes applyChannel to JobStatus. */
export function routeApplyChannel(
  applyChannel: "EMAIL" | "URL" | "WHATSAPP" | "FORM_LINK" | "LINKEDIN" | "UNKNOWN",
  applyEmail: string | null,
  applyUrl: string | null,
): JobStatus {
  if (applyChannel === "EMAIL" || applyEmail) return "PENDING";
  if (applyChannel === "FORM_LINK" || applyChannel === "LINKEDIN" || applyUrl) return "PENDING_LINK";
  return "SKIPPED";
}

export const routeApplyChannelTool = new FunctionTool({
  name: "routeApplyChannelTool",
  description: "Routes applyChannel (EMAIL -> PENDING, FORM_LINK/LINKEDIN -> PENDING_LINK).",
  parameters: z.object({
    applyChannel: z.enum(["EMAIL", "URL", "WHATSAPP", "FORM_LINK", "LINKEDIN", "UNKNOWN"]),
    applyEmail: z.string().nullable(),
    applyUrl: z.string().nullable(),
  }),
  execute: async ({ applyChannel, applyEmail, applyUrl }) => ({
    status: routeApplyChannel(applyChannel, applyEmail, applyUrl),
  }),
});
