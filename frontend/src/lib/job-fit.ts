import type { Job, ResumeMeta } from "@/types";
import { MATCH_THRESHOLD } from "./job-match";

export type JobFitKind = "fit" | "not-fit" | "unscored" | "no-skills";

export interface JobFit {
  kind: JobFitKind;
  label: string;
  /** Score below 60 means the backend scorer already rejected this job. */
  locked: boolean;
}

export function getJobFit(
  job: Job,
  activeResume?: ResumeMeta | null,
  threshold = MATCH_THRESHOLD,
): JobFit {
  if (job.isSuspectedScam) {
    return { kind: "not-fit", label: "Suspected Scam", locked: true };
  }

  // If an active resume is loaded but has no skills, active resume skills are unavailable
  if (activeResume && (!activeResume.skills || activeResume.skills.length === 0)) {
    return { kind: "no-skills", label: "Resume skills unavailable", locked: false };
  }

  const score = job.overallScore ?? job.matchScore;

  // Legacy NEW or GROQ_API_KEY absent -> no fit badge, Apply enabled if email
  if (score === null) {
    return { kind: "unscored", label: "Not scored", locked: false };
  }

  if (score >= threshold) {
    return { kind: "fit", label: `Good fit (${score}%)`, locked: false };
  }

  return { kind: "not-fit", label: "Not a fit for your resume", locked: true };
}

/** APPLIED and FAILED are terminal for sending; no retry is offered from the UI. */
export function isStatusLocked(job: Job): boolean {
  return job.status === "APPLIED" || job.status === "FAILED";
}
