import { createHash } from "node:crypto";
import type { z } from "zod";
import { createLogger } from "../lib/logger";
import { prisma } from "../lib/prisma";
import { HttpError } from "../middlewares/error-handler";
import { scoreJob, type ParsedJobResult } from "../modules/jobs/job-scorer";
import type { IngestResponse, JobDTO, JobRecord, JobStatus } from "../types";
import { routeApplyChannel } from "./ai/jobAgent";
import { getProfilePreferences } from "./profile.service";
import { uploadJobFlyer } from "./storage/cloudinary";
import { ingestSchema } from "../validation";

const log = createLogger("jobs");

type IngestInput = z.infer<typeof ingestSchema>;

/** Normalize whitespace/case so the same post seen in many groups is stored once. */
export function hashJobText(text: string): string {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, " ");
  return createHash("sha256").update(normalized).digest("hex");
}

export async function ingestJob(userId: number, input: IngestInput): Promise<IngestResponse> {
  const { source, sourceRef, sourcePlatform, sourceSubType, sourceName, rawText, imageBase64, imageMimeType } = input;
  const dedupeHash = hashJobText(rawText);

  // Dedupe per account: two users may both receive the same WhatsApp post.
  const existing = await prisma.job.findUnique({
    where: { userId_dedupeHash: { userId, dedupeHash } },
    select: { id: true },
  });
  if (existing) {
    return { status: "duplicate", id: existing.id };
  }

  // Score first: a post without an apply email must never reach the database.
  const profile = await getProfilePreferences(userId);
  let scored: ParsedJobResult | null;
  try {
    scored = await scoreJob(rawText, profile, imageBase64, imageMimeType);
  } catch (err) {
    log.error({ err, sourceRef }, "job scoring failed");
    throw new HttpError(502, "Job scoring failed");
  }

  const sourceType = imageBase64 && imageMimeType ? "IMAGE_FLYER" : "TEXT";
  let rawImageUrl: string | null = null;
  if (imageBase64 && imageMimeType) {
    try {
      const uploaded = await uploadJobFlyer(imageBase64, imageMimeType);
      rawImageUrl = uploaded?.url ?? null;
    } catch (err) {
      log.warn({ err, sourceRef }, "Cloudinary flyer upload failed");
    }
  }

  if (!scored) {
    // No AGENT_API_KEY: we cannot decide the no-email case, so keep the NEW draft flow.
    const job = await prisma.job.create({
      data: { userId, source, sourceRef, dedupeHash, rawText, status: "NEW", sourceType },
      select: { id: true },
    });
    return { status: "created", id: job.id };
  }

  if (!scored.isJobPosting) {
    log.info({ sourceRef }, "noise gatekeeper dropped non-job posting");
    return { status: "skipped_noise", id: null };
  }

  if (!scored.applyEmail && !scored.applyUrl) {
    log.info({ sourceRef, overallScore: scored.overallScore }, "job skipped: no apply email or url, not saved");
    return { status: "skipped_no_email", id: null };
  }

  // Suspected scams, failed location match, or score < minMatchScore are blocked from PENDING.
  const status: JobStatus =
    scored.isSuspectedScam || !scored.locationMatchPassed || scored.overallScore < profile.minMatchScore
      ? "SKIPPED"
      : routeApplyChannel(scored.applyChannel, scored.applyEmail, scored.applyUrl);

  const job = await prisma.job.create({
    data: {
      userId,
      source,
      sourceRef,
      sourcePlatform: sourcePlatform ?? (source === "WHATSAPP" ? "WHATSAPP" : source),
      sourceSubType: sourceSubType ?? null,
      sourceName: sourceName ?? null,
      dedupeHash,
      rawText,
      status,
      isJobPosting: scored.isJobPosting,
      sourceType,
      rawImageUrl,
      title: scored.title,
      companyName: scored.companyName,
      location: scored.location,
      locationCity: scored.locationCity,
      workMode: scored.workMode,
      experienceMin: scored.experienceMin,
      experienceMax: scored.experienceMax,
      skills: JSON.stringify(scored.requiredSkills),
      requiredSkillsJson: JSON.stringify(scored.requiredSkills),
      matchedSkillsJson: JSON.stringify(scored.matchedSkills),
      missingSkillsJson: JSON.stringify(scored.missingSkills),
      skillMatchScore: scored.skillMatchScore,
      locationMatchPassed: scored.locationMatchPassed,
      locationMatchReason: scored.locationMatchReason,
      overallScore: scored.overallScore,
      scoreReasoning: scored.scoreReasoning,
      applyEmail: scored.applyEmail,
      applyChannel: scored.applyChannel,
      applyUrl: scored.applyUrl,
      scamRiskScore: scored.scamRiskScore,
      scamFlagsJson: JSON.stringify(scored.scamFlags),
      isSuspectedScam: scored.isSuspectedScam,
      tailoredEmailSubject: scored.tailoredEmailSubject,
      tailoredEmailBody: scored.tailoredEmailBody,
      matchScore: scored.overallScore,
      matchReason: scored.scoreReasoning,
    },
    select: { id: true },
  });

  return { status: "created", id: job.id };
}

export interface ListJobsOptions {
  page?: number;
  limit?: number;
  status?: JobStatus;
  search?: string;
  hideNoise?: boolean;
}

export async function listJobs(userId: number, options: ListJobsOptions = {}) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(50, Math.max(1, options.limit ?? 12));
  const hideNoise = options.hideNoise ?? true;

  // QA-061: one base filter (account + noise) shared by the list and every stat count,
  // so stats describe exactly the rows the user can see.
  const base: Record<string, unknown> = { userId };
  if (hideNoise) {
    base.isJobPosting = true;
    base.NOT = [
      { title: null, matchScore: 0 },
      { title: "Untitled Role", matchScore: 0 },
      { title: null, matchScore: null },
    ];
  }

  const where: Record<string, unknown> = { ...base };
  if (options.status) where.status = options.status;
  if (options.search?.trim()) {
    const q = options.search.trim();
    where.OR = [
      { title: { contains: q } },
      { companyName: { contains: q } },
      { locationCity: { contains: q } },
      { rawText: { contains: q } },
    ];
  }

  const [rows, total, totalAll, pending, applied, skipped, profile] = await Promise.all([
    prisma.job.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.job.count({ where }),
    prisma.job.count({ where: base }),
    prisma.job.count({ where: { ...base, status: "PENDING" } }),
    prisma.job.count({ where: { ...base, status: "APPLIED" } }),
    prisma.job.count({ where: { ...base, status: "SKIPPED" } }),
    getProfilePreferences(userId),
  ]);

  const items = rows.map(toJobDTO);

  return {
    items,
    jobs: items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    activeMinMatchScore: profile.minMatchScore,
    stats: {
      total: totalAll,
      pending,
      applied,
      skipped,
    },
  };
}

export async function getJobById(userId: number, id: number): Promise<JobDTO> {
  // Another account's job id is reported as not found, never revealed.
  const job = await prisma.job.findFirst({ where: { id, userId } });
  if (!job) throw new HttpError(404, "Job not found");
  return toJobDTO(job);
}

export async function simulateJob(userId: number, input: {
  rawText?: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<JobDTO> {
  const rawText = input.rawText?.trim() || "[Simulated Job Flyer]";
  const dedupeHash = hashJobText(`${rawText}-${Date.now()}`);
  const profile = await getProfilePreferences(userId);
  let scored: ParsedJobResult | null;
  try {
    scored = await scoreJob(rawText, profile, input.imageBase64, input.imageMimeType);
  } catch (err) {
    log.error({ err }, "simulate scoring failed");
    throw new HttpError(502, "AI scoring failed, so the job was not saved. Try again in a minute.");
  }
  // QA-042: without a score the row would be an untitled 0% card that the default
  // noise filter hides, while the UI reported success. Say so and store nothing.
  if (!scored) {
    throw new HttpError(503, "AI scoring is not configured (AGENT_API_KEY missing), so the job was not saved.");
  }
  const sourceType = input.imageBase64 && input.imageMimeType ? "IMAGE_FLYER" : "TEXT";
  let rawImageUrl: string | null = null;
  if (input.imageBase64 && input.imageMimeType) {
    try {
      const uploaded = await uploadJobFlyer(input.imageBase64, input.imageMimeType);
      rawImageUrl = uploaded?.url ?? null;
    } catch (err) {
      log.warn({ err }, "Cloudinary simulate flyer upload failed");
    }
  }

  const status: JobStatus =
    !scored.isJobPosting || scored.isSuspectedScam || !scored.locationMatchPassed || scored.overallScore < profile.minMatchScore
      ? "SKIPPED"
      : routeApplyChannel(scored.applyChannel, scored.applyEmail, scored.applyUrl);

  const job = await prisma.job.create({
    data: {
      userId,
      source: "WHATSAPP",
      sourceRef: "simulate",
      sourcePlatform: "SIMULATE",
      sourceSubType: input.imageBase64 ? "FLYER" : "MANUAL",
      sourceName: "Live Simulator",
      dedupeHash,
      rawText,
      status,
      isJobPosting: scored.isJobPosting,
      sourceType,
      rawImageUrl,
      title: scored.title,
      companyName: scored.companyName,
      location: scored.location,
      locationCity: scored.locationCity,
      workMode: scored.workMode,
      experienceMin: scored.experienceMin,
      experienceMax: scored.experienceMax,
      skills: JSON.stringify(scored.requiredSkills),
      requiredSkillsJson: JSON.stringify(scored.requiredSkills),
      matchedSkillsJson: JSON.stringify(scored.matchedSkills),
      missingSkillsJson: JSON.stringify(scored.missingSkills),
      skillMatchScore: scored.skillMatchScore,
      locationMatchPassed: scored.locationMatchPassed,
      locationMatchReason: scored.locationMatchReason,
      overallScore: scored.overallScore,
      scoreReasoning: scored.scoreReasoning,
      applyEmail: scored.applyEmail,
      applyChannel: scored.applyChannel,
      applyUrl: scored.applyUrl,
      scamRiskScore: scored.scamRiskScore,
      scamFlagsJson: JSON.stringify(scored.scamFlags),
      isSuspectedScam: scored.isSuspectedScam,
      tailoredEmailSubject: scored.tailoredEmailSubject,
      tailoredEmailBody: scored.tailoredEmailBody,
      matchScore: scored.overallScore,
      matchReason: scored.scoreReasoning,
    },
  });

  return toJobDTO(job);
}

/** Prisma Date -> ISO string, matching what res.json() produced before the split. */
function toJobDTO(job: JobRecord): JobDTO {
  return {
    ...job,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}
