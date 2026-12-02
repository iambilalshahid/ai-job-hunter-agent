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

const RESUMES_DIR = "./data/resumes";
const INDEX_PATH = `${RESUMES_DIR}/index.json`;

function readIndex(): ResumeRecord[] {
  if (!existsSync(INDEX_PATH)) return [];
  const items = JSON.parse(readFileSync(INDEX_PATH, "utf8")) as ResumeRecord[];
  // Legacy entries have no skills field; treat them as empty, never undefined.
  return items.map((item) => ({ ...item, skills: normalizeSkills(item.skills) }));
}

function writeIndex(items: ResumeRecord[]) {
  mkdirSync(RESUMES_DIR, { recursive: true });
  const tempPath = `${INDEX_PATH}.tmp`;
  writeFileSync(tempPath, JSON.stringify(items, null, 2));
  renameSync(tempPath, INDEX_PATH);
}

export function listResumes(): ResumeListResponse {
  return { resumes: readIndex() };
}

/** Scoring input: only the active resume's stored skills, never a hardcoded profile. */
export function getActiveResumeSkills(): string[] {
  return readIndex().find((r) => r.isActive)?.skills ?? [];
}

/** Skills are edited from /resumes; inactive resumes are editable but not scored. */
export async function updateResumeSkills(id: string, skills: string[]): Promise<ResumeSkillsResponse> {
  const items = readIndex();
  const current = items.find((r) => r.id === id);
  if (!current) throw new HttpError(404, "Resume not found");

  const normalized = normalizeSkills(skills);
  const updated: ResumeRecord = { ...current, skills: normalized };
  const resumes = items.map((r) => (r.id === id ? updated : r));
  writeIndex(resumes);

  if (updated.isActive) {
    await updateProfilePreferences({ extractedSkills: normalized });
  }

  return { resume: updated, resumes };
}

export async function uploadResume(filename: string, contentBase64: string) {
  mkdirSync(RESUMES_DIR, { recursive: true });
  const id = randomUUID().slice(0, 8);
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${id}-${safeName}`;
  const pdf = Buffer.from(contentBase64, "base64");

  const cloud = await uploadResumePdf(pdf, filename);
  if (!cloud) {
    // Local fallback when Cloudinary is not configured.
    writeFileSync(`${RESUMES_DIR}/${storedName}`, pdf);
  }

  const fallbackSkills = extractSkillsFromPdf(pdf);
  const existing = readIndex().map((r) => ({ ...r, isActive: false }));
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
  writeIndex(updated);

  const profile = await getOrCreateUserProfile();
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

export async function reanalyzeResume(id: string) {
  const item = readIndex().find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");

  let contentBase64: string;
  if (item.cloudinaryUrl) {
    const res = await fetch(item.cloudinaryUrl);
    if (!res.ok) throw new HttpError(502, "Failed to fetch resume from Cloudinary");
    contentBase64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  } else {
    const filePath = `${RESUMES_DIR}/${item.storedName}`;
    if (!existsSync(filePath)) {
      throw new HttpError(404, "Resume file not found on disk");
    }
    contentBase64 = readFileSync(filePath).toString("base64");
  }

  const profile = await getOrCreateUserProfile();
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

export async function getResumeStatus(id: string) {
  const resume = readIndex().find((r) => r.id === id) ?? null;
  const profile = await getOrCreateUserProfile();
  return {
    id,
    extractionStatus: profile.extractionStatus,
    extractionStage: profile.extractionStage,
    progress: getStageProgress(profile.extractionStage, profile.extractionStatus),
    resume,
  };
}

export async function updateResumeProfile(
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
  const profile = await getOrCreateUserProfile();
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
export async function getActiveResumeAttachment(): Promise<ResumeAttachment> {
  const item = readIndex().find((r) => r.isActive);
  if (!item) throw new HttpError(400, "No active resume uploaded");

  const basename = item.storedName;
  let buffer: Buffer;
  try {
    if (item.cloudinaryUrl) {
      const res = await fetch(item.cloudinaryUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buffer = Buffer.from(await res.arrayBuffer());
    } else {
      const filePath = `${RESUMES_DIR}/${basename}`;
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
export function getResumeFile(id: string): { filename: string; redirectUrl?: string; absolutePath?: string } {
  const item = readIndex().find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");
  if (item.cloudinaryUrl) {
    return { filename: item.filename, redirectUrl: item.cloudinaryUrl };
  }
  const filePath = `${RESUMES_DIR}/${item.storedName}`;
  if (!existsSync(filePath)) throw new HttpError(404, "File not found on disk");
  return { filename: item.filename, absolutePath: resolve(filePath) };
}

export function activateResume(id: string): ResumeListResponse {
  const items = readIndex();
  if (!items.some((r) => r.id === id)) {
    throw new HttpError(404, "Resume not found");
  }
  const updated = items.map((r) => ({ ...r, isActive: r.id === id }));
  writeIndex(updated);
  return { resumes: updated };
}

export async function deleteResume(id: string): Promise<ResumeDeleteResponse> {
  const items = readIndex();
  const item = items.find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");

  if (item.cloudinaryPublicId) {
    await deleteAsset(item.cloudinaryPublicId, "image");
  }
  if (item.introVideoPublicId) {
    await deleteAsset(item.introVideoPublicId, "video");
  }

  const filePath = `${RESUMES_DIR}/${item.storedName}`;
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
  writeIndex(updated);
  return { ok: true, resumes: updated };
}

export async function uploadResumeIntroVideo(id: string, filename: string, buffer: Buffer) {
  const items = readIndex();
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
  writeIndex(resumes);

  if (updatedItem.isActive) {
    const profile = await getOrCreateUserProfile();
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { introVideoUrl: uploaded.url, introVideoPublicId: uploaded.publicId },
    });
  }

  return { resume: updatedItem, thumbnailUrl: uploaded.thumbnailUrl };
}

export async function deleteResumeIntroVideo(id: string) {
  const items = readIndex();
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
  writeIndex(resumes);

  if (updatedItem.isActive) {
    const profile = await getOrCreateUserProfile();
    await prisma.userProfile.update({
      where: { id: profile.id },
      data: { introVideoUrl: null, introVideoPublicId: null },
    });
  }

  return { ok: true, resume: updatedItem };
}
