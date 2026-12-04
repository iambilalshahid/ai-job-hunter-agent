/** One entry in backend/data/resumes/index.json and the API responses. */
export type ResumeRecord = {
  id: string;
  filename: string;
  storedName: string;
  uploadedAt: string;
  isActive: boolean;
  skills: string[];
  cloudinaryUrl?: string | null;
  cloudinaryPublicId?: string | null;
  introVideoUrl?: string | null;
  introVideoPublicId?: string | null;
};

export type ResumeListResponse = { resumes: ResumeRecord[] };

/** A resume as sent to the frontend: the active one carries the account's Gemini analysis (QA-045). */
export type ResumeView = ResumeRecord & {
  extractionStatus?: "pending" | "processing" | "completed" | "failed";
  extractionStep?: string;
  introSummary?: string | null;
  primaryRole?: string | null;
  yearsOfExperience?: number | null;
  experiences?: unknown[];
  projects?: unknown[];
  certificates?: unknown[];
  suggestedSkills?: string[];
};
export type ResumeUploadResponse = { resume: ResumeRecord; resumes: ResumeRecord[] };
export type ResumeSkillsResponse = { resume: ResumeRecord; resumes: ResumeRecord[] };
export type ResumeDeleteResponse = { ok: true; resumes: ResumeRecord[] };

/** Base64 PDF payload handed to the mail sender; never exposes a disk path. */
export type ResumeAttachment = { filename: string; contentBase64: string };
