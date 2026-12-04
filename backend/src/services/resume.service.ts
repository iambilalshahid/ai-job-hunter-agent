import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { createLogger } from "../lib/logger";
import { HttpError } from "../middlewares/error-handler";
import type {
  ResumeAttachment,
  ResumeDeleteResponse,
  ResumeListResponse,
  ResumeRecord,
  ResumeView,
  ResumeSkillsResponse,
  ResumeUploadResponse,
} from "../types";
import { extractSkillsFromPdf, normalizeSkills } from "./skill-extractor";
import { getStageProgress, runResumeIntelligenceAgent } from "./ai/resumeAgent";
import { getOrCreateUserProfile, updateProfilePreferences } from "./profile.service";
import { deleteAsset, downloadResumePdf, uploadIntroVideo, uploadResumePdf } from "./storage/cloudinary";
import { prisma } from "../lib/prisma";
import type { UpdateResumeProfileInput } from "../validation";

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

// Prisma ExtractionStatus → the lowercase status the frontend's ResumeMeta expects.
const EXTRACTION_STATUS = {
  PENDING: "pending",
  PROCESSING: "processing",
  READY: "completed",
  FAILED: "failed",
} as const;

// A run killed by a restart never writes FAILED; after this long PROCESSING is reported as failed
// so the user can start it again (Gemini calls are capped at 3 minutes).
const STALE_PROCESSING_MS = 10 * 60 * 1000;

function publicExtractionStatus(profile: { extractionStatus: string; updatedAt: Date }) {
  if (profile.extractionStatus === "PROCESSING" && Date.now() - profile.updatedAt.getTime() > STALE_PROCESSING_MS) {
    return "failed" as const;
  }
  return EXTRACTION_STATUS[profile.extractionStatus as keyof typeof EXTRACTION_STATUS] ?? "pending";
}

function parseJsonArray(value: string | null | undefined): unknown[] {
  try {
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * QA-045: the Gemini analysis is stored on the account's UserProfile, but the Resumes page
 * reads it from the active resume item. Attach it there (additive; index.json is unchanged).
 */
async function withAnalysis(userId: number, items: ResumeRecord[]): Promise<ResumeView[]> {
  if (!items.some((r) => r.isActive)) return items;
  const profile = await getOrCreateUserProfile(userId);
  const analysis = {
    extractionStatus: publicExtractionStatus(profile),
    extractionStep: profile.extractionStage ?? undefined,
    introSummary: profile.introSummary,
    primaryRole: profile.primaryRole,
    yearsOfExperience: profile.yearsOfExperience,
    experiences: parseJsonArray(profile.experiencesJson),
    projects: parseJsonArray(profile.projectsJson),
    certificates: parseJsonArray(profile.certificatesJson),
    suggestedSkills: parseJsonArray(profile.suggestedSkillsJson) as string[],
  };
  return items.map((r) => (r.isActive ? { ...r, ...analysis } : r));
}

export async function listResumes(userId: number): Promise<{ resumes: ResumeView[] }> {
  return { resumes: await withAnalysis(userId, readIndex(userId)) };
}

/**
 * After an analysis finishes, give the analyzed resume the confirmed skills when it has none,
 * since job scoring reads skills from the resume (getActiveResumeSkills). Never overwrites
 * skills the user already has.
 */
async function syncAnalyzedSkills(userId: number, id: string): Promise<void> {
  try {
    const profile = await getOrCreateUserProfile(userId);
    if (profile.extractionStatus !== "READY") return;
    const confirmed = normalizeSkills(parseJsonArray(profile.confirmedSkillsJson) as string[]);
    if (confirmed.length === 0) return;
    const items = readIndex(userId);
    const target = items.find((r) => r.id === id);
    if (!target || target.skills.length > 0) return;
    target.skills = confirmed;
    writeIndex(userId, items);
  } catch (err) {
    log.warn({ err, userId, id }, "could not copy analyzed skills to the resume");
  }
}

/** Scoring input: only the active resume's stored skills, never a hardcoded profile. */
export function getActiveResumeSkills(userId: number): string[] {
  return readIndex(userId).find((r) => r.isActive)?.skills ?? [];
}

/**
 * QA-056: job scoring reads UserProfile.extractedSkillsJson, so whenever the active resume
 * changes (upload, activate, delete-active) the profile gets the new active resume's skills
 * ([] when no resume is left). Analysis fields stay per account and are only shown on the
 * active resume (withAnalysis).
 */
async function syncActiveResumeSkills(userId: number, items: ResumeRecord[]): Promise<void> {
  const skills = normalizeSkills(items.find((r) => r.isActive)?.skills ?? []);
  const profile = await getOrCreateUserProfile(userId);
  await prisma.userProfile.update({
    where: { id: profile.id },
    data: { extractedSkillsJson: JSON.stringify(skills) },
  });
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

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const MAX_INTRO_VIDEO_BYTES = 50 * 1024 * 1024;

/** "../../evil.pdf" or "C:\\x\\cv.pdf" → "evil.pdf" / "cv.pdf": the client name minus any path or control chars. */
function displayFilename(filename: string, fallback: string): string {
  const base = filename.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return cleaned && cleaned !== "." && cleaned !== ".." ? cleaned.slice(0, 200) : fallback;
}

/** QA-055: only a real PDF of 1 byte..10 MB may become the active resume. Checked before any write. */
function assertPdfUpload(pdf: Buffer): void {
  if (pdf.length === 0 || pdf.length > MAX_RESUME_BYTES) {
    throw new HttpError(400, "Resume file must be between 1 byte and 10 MB");
  }
  if (!pdf.subarray(0, 5).toString("latin1").startsWith("%PDF-")) {
    throw new HttpError(400, "Only PDF files are accepted");
  }
}

export async function uploadResume(userId: number, rawFilename: string, contentBase64: string) {
  const pdf = Buffer.from(contentBase64, "base64");
  assertPdfUpload(pdf);
  const filename = displayFilename(rawFilename, "resume.pdf");

  mkdirSync(userResumesDir(userId), { recursive: true });
  const id = randomUUID().slice(0, 8);
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${id}-${safeName}`;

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
      // QA-056: the new upload is the active resume; score with its skills until analysis finishes.
      extractedSkillsJson: JSON.stringify(normalizeSkills(fallbackSkills)),
    },
  });

  // Kick off async ADK ResumeIntelligenceAgent so POST /api/resume returns immediately.
  void runResumeIntelligenceAgent(profile.id, contentBase64, fallbackSkills).then(() => syncAnalyzedSkills(userId, id));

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

  const contentBase64 = (await loadResumePdf(userId, item)).toString("base64");

  const profile = await getOrCreateUserProfile(userId);
  await prisma.userProfile.update({
    where: { id: profile.id },
    data: { extractionStatus: "PROCESSING", extractionStage: "PARSING_PDF" },
  });

  void runResumeIntelligenceAgent(profile.id, contentBase64, item.skills).then(() => syncAnalyzedSkills(userId, id));

  return {
    id,
    status: "PROCESSING",
    stage: "PARSING_PDF",
  };
}

export async function getResumeStatus(userId: number, id: string) {
  const items = readIndex(userId);
  if (!items.some((r) => r.id === id)) throw new HttpError(404, "Resume not found");
  const resume = (await withAnalysis(userId, items)).find((r) => r.id === id) ?? null;
  const profile = await getOrCreateUserProfile(userId);
  return {
    id,
    extractionStatus: profile.extractionStatus,
    extractionStage: profile.extractionStage,
    progress: getStageProgress(profile.extractionStage, profile.extractionStatus),
    // Fields the frontend's ResumeStatusResponse reads (QA-045).
    status: publicExtractionStatus(profile),
    step: profile.extractionStage ?? undefined,
    resume,
  };
}

export async function updateResumeProfile(
  userId: number,
  id: string,
  patch: UpdateResumeProfileInput,
) {
  // QA-056: the analysis is stored per account, but the id must still name one of the user's resumes.
  if (!readIndex(userId).some((r) => r.id === id)) throw new HttpError(404, "Resume not found");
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
/**
 * The PDF bytes for a resume: local copy first, then Cloudinary's signed download,
 * then the public URL (works only when the account allows PDF delivery).
 */
async function loadResumePdf(userId: number, item: ResumeRecord): Promise<Buffer> {
  const filePath = `${userResumesDir(userId)}/${item.storedName}`;
  if (existsSync(filePath)) return readFileSync(filePath);

  if (item.cloudinaryPublicId) {
    const signed = await downloadResumePdf(item.cloudinaryPublicId);
    if (signed) return signed;
  }
  if (item.cloudinaryUrl) {
    const res = await fetch(item.cloudinaryUrl, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (res?.ok) return Buffer.from(await res.arrayBuffer());
    log.warn({ status: res?.status, id: item.id }, "public Cloudinary resume URL not readable");
    throw new HttpError(502, "Failed to fetch resume from Cloudinary");
  }
  throw new HttpError(404, "Resume file not found");
}

/** Streams the PDF from the backend, so the browser never hits Cloudinary's blocked PDF URL. */
export async function getResumeFile(userId: number, id: string): Promise<{ filename: string; content: Buffer }> {
  const item = readIndex(userId).find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");
  return { filename: item.filename, content: await loadResumePdf(userId, item) };
}

export async function activateResume(userId: number, id: string): Promise<ResumeListResponse> {
  const items = readIndex(userId);
  if (!items.some((r) => r.id === id)) {
    throw new HttpError(404, "Resume not found");
  }
  const updated = items.map((r) => ({ ...r, isActive: r.id === id }));
  writeIndex(userId, updated);
  await syncActiveResumeSkills(userId, updated);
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
  if (item.isActive) await syncActiveResumeSkills(userId, updated);
  return { ok: true, resumes: updated };
}

export async function uploadResumeIntroVideo(userId: number, id: string, rawFilename: string, buffer: Buffer) {
  const items = readIndex(userId);
  const item = items.find((r) => r.id === id);
  if (!item) throw new HttpError(404, "Resume not found");
  if (buffer.length === 0) throw new HttpError(400, "Intro video is empty");
  if (buffer.length > MAX_INTRO_VIDEO_BYTES) throw new HttpError(413, "Intro video exceeds 50MB limit");
  const filename = displayFilename(rawFilename, "intro.mp4");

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
