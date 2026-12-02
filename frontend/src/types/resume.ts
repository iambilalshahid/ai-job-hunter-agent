export interface ResumeExperience {
  company: string;
  role: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  companyLogoUrl?: string | null;
}

export interface ResumeProject {
  name: string;
  description?: string;
  techStack?: string[];
  url?: string | null;
}

export interface ResumeCertificate {
  name: string;
  issuer?: string;
  year?: string;
}

export interface ResumeMeta {
  id: string;
  filename: string;
  uploadedAt: string;
  isActive: boolean;
  cloudinaryUrl?: string | null;
  introVideoUrl?: string | null;
  skills?: string[];
  suggestedSkills?: string[];
  extractionStatus?: "pending" | "processing" | "completed" | "failed";
  extractionStep?: string;
  introSummary?: string | null;
  primaryRole?: string | null;
  yearsOfExperience?: number | null;
  experiences?: ResumeExperience[];
  projects?: ResumeProject[];
  certificates?: ResumeCertificate[];
}

export interface ResumeStatusResponse {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  step?: string;
  resume?: ResumeMeta;
}

export interface ResumeSkillsResponse {
  resume: ResumeMeta;
  resumes: ResumeMeta[];
}

export interface ResumePreview {
  file: File;
  url: string;
  base64: string;
}
