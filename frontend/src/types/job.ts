export const JOB_STATUSES = ["NEW", "PENDING", "APPLIED", "SKIPPED", "FAILED"] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];
export type JobStatusFilter = "ALL" | JobStatus;

export interface Job {
  id: number;
  source: "WHATSAPP" | "CAREER_PAGE" | "EMAIL_ALERT" | "SIMULATE";
  sourceType?: "TEXT" | "IMAGE_FLYER" | "MULTIMODAL";
  sourcePlatform?: string | null;
  sourceSubType?: string | null;
  sourceName?: string | null;
  sourceRef: string | null;
  rawText: string;
  rawImageUrl?: string | null;
  title: string | null;
  companyName: string | null;
  location: string | null;
  locationCity?: string | null;
  workMode?: string | null;
  applyEmail: string | null;
  requiredSkills?: string[];
  matchedSkills?: string[];
  missingSkills?: string[];
  skillMatchScore?: number | null;
  locationMatchPassed?: boolean | null;
  locationMatchReason?: string | null;
  matchScore: number | null;
  matchReason: string | null;
  overallScore?: number | null;
  scoreReasoning?: string | null;
  isSuspectedScam?: boolean;
  scamRiskScore?: number | null;
  scamFlags?: string[];
  tailoredEmailSubject?: string | null;
  tailoredEmailBody?: string | null;
  status: JobStatus;
  createdAt: string;
}
