import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createLogger } from "../lib/logger";
import { HttpError } from "../middlewares/error-handler";
import type {
  ResumeAttachment,
  ResumeDeleteResponse,
  ResumeListResponse,
  ResumeRecord,
  ResumeSkillsResponse,
  ResumeUploadResponse,
} from "../types";
import { extractSkillsFromPdf, normalizeSkills } from "./skill-extractor";
import { getStageProgress, runResumeIntelligenceAgent } from "./ai/resumeAgent";
import { getOrCreateUserProfile, updateProfilePreferences } from "./profile.service";
import { deleteAsset, uploadIntroVideo, uploadResumePdf } from "./storage/cloudinary";
import { prisma } from "../lib/prisma";

const log = createLogger("resume");

export const RESUMES_DIR = "./data/resumes";

/** Each account has its own folder and index, so resume ids from another user never resolve. */
export function userResumesDir(userId: number): string {
  return `${RESUMES_DIR}/u${userId}`;
}

function indexPath(userId: number): string {
  return `${userResumesDir(userId)}/index.json`;
}

function readIndex(userId: number): ResumeRecord[] {
  const path = indexPath(userId);
  if (!existsSync(path)) return [];
  const items = JSON.parse(readFileSync(path, "utf8")) as ResumeRecord[];
  // Legacy entries have no skills field; treat them as empty, never undefined.
  return items.map((item) => ({ ...item, skills: normalizeSkills(item.skills) }));
}

function writeIndex(userId: number, items: ResumeRecord[]) {
  mkdirSync(userResumesDir(userId), { recursive: true });
  const path = indexPath(userId);
  const tempPath = `${path}.tmp`;
  writeFileSync(tempPath, JSON.stringify(items, null, 2));
  renameSync(tempPath, path);
}

export function listResumes(userId: number): ResumeListResponse {
  return { resumes: readIndex(userId) };
}

/** Scoring input: only the active resume's stored skills, never a hardcoded profile. */
export function getActiveResumeSkills(userId: number): string[] {
  return readIndex(userId).find((r) => r.isActive)?.skills ?? [];
}

/** Skills are edited from /resumes; inactive resumes are editable but not scored. */
export async function updateResumeSkills(userId: number, id: string, skills: string[]): Promise<ResumeSkillsResponse> {
  const items = readIndex(userId);
  const current = items.find((r) => r.id === id);
  if (!current) throw new HttpError(404, "Resume not found");

  const normalized = normalizeSkills(skills);
  const updated: ResumeRecord = { ...current, skills: normalized };
  const resumes = items.map((r) => (r.id === id ? updated : r));
  writeIndex(userId, resumes);

  if (updated.isActive) {
    await updateProfilePreferences(userId, { extractedSkills: normalized });
  }

  return { resume: updated, resumes };
}

export async function uploadResume(userId: number, filename: string, contentBase64: string) {
  mkdirSync(userResumesDir(userId), { recursive: true });
  const id = randomUUID().slice(0, 8);
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${id}-${safeName}`;
  const pdf = Buffer.from(contentBase64, "base64");

  const cloud = await uploadResumePdf(pdf, filename);
  if (!cloud) {
    // Local fallback when Cloudinary is not configured.
    writeFileSync(`${userResumesDir(userId)}/${storedName}`, pdf);
  }

  const fallbackSkills = extractSkillsFromPdf(pdf);
  const existing = readIndex(userId).map((r) => ({ ...r, isActive: false }));
  const created: ResumeRecord = {
    id,
    filename,
    storedName,
    uploadedAt: new Date().toISOString(),
    isActive: true,
    skills: fallbackSkills,
    cloudinaryUrl: cloud?.url ?? null,
    cloudinaryPublicId: cloud?.publicId ?? null,
  };

  const updated = [created, ...existing];
  writeIndex(userId, updated);

  const profile = await getOrCreateUserProfile(userId);
  await prisma.userProfile.update({
    where: { id: profile.id },
    data: {
      extractionStatus: "PROCESSING",
      extractionStage: "PARSING_PDF",
      cloudinaryUrl: cloud?.url ?? null,
      cloudinaryPublicId: cloud?.publicId ?? null,
    },
  });

  // Kick off async ADK ResumeIntelligenceAgent so POST /api/resume returns immediately.
  void runResumeIntelligenceAgent(profile.id, contentBase64, fallbackSkills);

  return {
    id,
    status: "PROCESSING",
    stage: "PARSING_PDF",
    resume: created,
    resumes: updated,
  };
}

export async function reanalyzeResume(userId: number, id: string) {
  const item = readIndex(userId).find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");

  let contentBase64: string;
  if (item.cloudinaryUrl) {
    const res = await fetch(item.cloudinaryUrl);
    if (!res.ok) throw new HttpError(502, "Failed to fetch resume from Cloudinary");
    contentBase64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  } else {
    const filePath = `${userResumesDir(userId)}/${item.storedName}`;
    if (!existsSync(filePath)) {
      throw new HttpError(404, "Resume file not found on disk");
    }
    contentBase64 = readFileSync(filePath).toString("base64");
  }

  const profile = await getOrCreateUserProfile(userId);
  await prisma.userProfile.update({
    where: { id: profile.id },
    data: { extractionStatus: "PROCESSING", extractionStage: "PARSING_PDF" },
  });

  void runResumeIntelligenceAgent(profile.id, contentBase64, item.skills);

  return {
    id,
    status: "PROCESSING",
    stage: "PARSING_PDF",
  };
}

export async function getResumeStatus(userId: number, id: string) {
  const resume = readIndex(userId).find((r) => r.id === id) ?? null;
  const profile = await getOrCreateUserProfile(userId);
  return {
    id,
    extractionStatus: profile.extractionStatus,
    extractionStage: profile.extractionStage,
    progress: getStageProgress(profile.extractionStage, profile.extractionStatus),
    resume,
  };
}

export async function updateResumeProfile(
  userId: number,
  _id: string,
  patch: {
    introSummary?: string | null;
    experiences?: unknown[];
    projects?: unknown[];
    certificates?: unknown[];
    milestones?: unknown[];
    confirmedSkills?: string[];
    suggestedSkills?: string[];
  },
) {
  const profile = await getOrCreateUserProfile(userId);
  const confirmed = patch.confirmedSkills ? normalizeSkills(patch.confirmedSkills) : undefined;
  const suggested = patch.suggestedSkills ? normalizeSkills(patch.suggestedSkills) : undefined;

  const updated = await prisma.userProfile.update({
    where: { id: profile.id },
    data: {
      ...(patch.introSummary !== undefined
        ? { introSummary: patch.introSummary, resumeSummary: patch.introSummary }
        : {}),
      ...(patch.experiences !== undefined ? { experiencesJson: JSON.stringify(patch.experiences) } : {}),
      ...(patch.projects !== undefined ? { projectsJson: JSON.stringify(patch.projects) } : {}),
      ...(patch.certificates !== undefined ? { certificatesJson: JSON.stringify(patch.certificates) } : {}),
      ...(patch.milestones !== undefined ? { milestonesJson: JSON.stringify(patch.milestones) } : {}),
      ...(confirmed !== undefined
        ? { confirmedSkillsJson: JSON.stringify(confirmed), extractedSkillsJson: JSON.stringify(confirmed) }
        : {}),
      ...(suggested !== undefined ? { suggestedSkillsJson: JSON.stringify(suggested) } : {}),
    },
  });

  return {
    id: updated.id,
    introSummary: updated.introSummary,
    experiences: JSON.parse(updated.experiencesJson),
    projects: JSON.parse(updated.projectsJson),
    certificates: JSON.parse(updated.certificatesJson),
    milestones: JSON.parse(updated.milestonesJson),
    confirmedSkills: JSON.parse(updated.confirmedSkillsJson),
    suggestedSkills: JSON.parse(updated.suggestedSkillsJson),
  };
}

/** Active CV as a base64 attachment. Fetches from Cloudinary if available, else local disk. */
export async function getActiveResumeAttachment(userId: number): Promise<ResumeAttachment> {
  const item = readIndex(userId).find((r) => r.isActive);
  if (!item) throw new HttpError(400, "No active resume uploaded");

  const basename = item.storedName;
  let buffer: Buffer;
  try {
    if (item.cloudinaryUrl) {
      const res = await fetch(item.cloudinaryUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buffer = Buffer.from(await res.arrayBuffer());
    } else {
      const filePath = `${userResumesDir(userId)}/${basename}`;
      if (!existsSync(filePath)) throw new Error("missing file");
      buffer = readFileSync(filePath);
    }
  } catch {
    log.error({ resume: basename }, "active resume file could not be read");
    throw new HttpError(502, "Active resume file could not be read");
  }

  if (!buffer.subarray(0, 5).toString("latin1").startsWith("%PDF-")) {
    log.error({ resume: basename }, "active resume file is not a valid PDF");
    throw new HttpError(502, "Active resume file is not a valid PDF");
  }

  return {
    filename: item.filename.replace(/[^a-zA-Z0-9._-]/g, "_"),
    contentBase64: buffer.toString("base64"),
  };
}

/** Resolved Cloudinary redirect URL or local path plus original filename. */
export function getResumeFile(userId: number, id: string): { filename: string; redirectUrl?: string; absolutePath?: string } {
  const item = readIndex(userId).find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");
  if (item.cloudinaryUrl) {
    return { filename: item.filename, redirectUrl: item.cloudinaryUrl };
  }
  const filePath = `${userResumesDir(userId)}/${item.storedName}`;
  if (!existsSync(filePath)) throw new HttpError(404, "File not found on disk");
  return { filename: item.filename, absolutePath: resolve(filePath) };
}

export function activateResume(userId: number, id: string): ResumeListResponse {
  const items = readIndex(userId);
  if (!items.some((r) => r.id === id)) {
    throw new HttpError(404, "Resume not found");
  }
  const updated = items.map((r) => ({ ...r, isActive: r.id === id }));
  writeIndex(userId, updated);
  return { resumes: updated };
}

export async function deleteResume(userId: number, id: string): Promise<ResumeDeleteResponse> {
  const items = readIndex(userId);
  const item = items.find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");

  if (item.cloudinaryPublicId) {
    await deleteAsset(item.cloudinaryPublicId, "image");
  }
  if (item.introVideoPublicId) {
    await deleteAsset(item.introVideoPublicId, "video");
  }

  const filePath = `${userResumesDir(userId)}/${item.storedName}`;
  if (existsSync(filePath)) {
    try {
      unlinkSync(filePath);
    } catch {
      // ignore disk removal error
    }
  }

  const updated = items.filter((r) => r.id !== id);
  if (item.isActive && updated[0]) {
    updated[0].isActive = true;
  }
  writeIndex(userId, updated);
  return { ok: true, resumes: updated };
}

export async function uploadResumeIntroVideo(userId: number, id: string, filename: string, buffer: Buffer) {
  const items = readIndex(userId);
  const item = items.find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");

  const uploaded = await uploadIntroVideo(buffer, filename);
  if (!uploaded) {
    throw new HttpError(503, "Cloudinary is not configured for video uploads");
  }

  if (item.introVideoPublicId) {
    await deleteAsset(item.introVideoPublicId, "video");
  }

  const updatedItem: ResumeRecord = {
    ...item,
    introVideoUrl: uploaded.url,
    introVideoPublicId: uploaded.publicId,
  };
  const resumes = items.map((r) => (r.id === id ? updatedItem : r));
  writeIndex(userId, resumes);

  if (updatedItem.isActive) {
    const profile = await getOrCreateUserProfile(userId);
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { introVideoUrl: uploaded.url, introVideoPublicId: uploaded.publicId },
    });
  }

  return { resume: updatedItem, thumbnailUrl: uploaded.thumbnailUrl };
}

export async function deleteResumeIntroVideo(userId: number, id: string) {
  const items = readIndex(userId);
  const item = items.find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");

  if (item.introVideoPublicId) {
    await deleteAsset(item.introVideoPublicId, "video");
  }

  const updatedItem: ResumeRecord = {
    ...item,
    introVideoUrl: null,
    introVideoPublicId: null,
  };
  const resumes = items.map((r) => (r.id === id ? updatedItem : r));
  writeIndex(userId, resumes);

  if (updatedItem.isActive) {
    const profile = await getOrCreateUserProfile(userId);
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { introVideoUrl: null, introVideoPublicId: null },
    });
  }

  return { ok: true, resume: updatedItem };
}
