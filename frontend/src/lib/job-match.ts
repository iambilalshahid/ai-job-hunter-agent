import type { Job } from "@/types";

/** Backend scorer keeps 60 as the apply/pending threshold. */
export const MATCH_THRESHOLD = 60;

export interface JobMatchInsight {
  /** SKIPPED / below-threshold jobs explain why they did not match. */
  label: "Match reason" | "No match reason";
  reason: string;
  /** Kept in the same block so the drawer never shows two competing reasons. */
  thresholdNote: string | null;
}

export function isBelowThreshold(job: Job, threshold = MATCH_THRESHOLD): boolean {
  const score = job.overallScore ?? job.matchScore;
  return score !== null && score < threshold;
}

export function isJobNonMatch(job: Job, threshold = MATCH_THRESHOLD): boolean {
  return job.status === "SKIPPED" || isBelowThreshold(job, threshold);
}

export function getJobMatchInsight(job: Job, threshold = MATCH_THRESHOLD): JobMatchInsight {
  const reason = (job.scoreReasoning ?? job.matchReason)?.trim() ?? "";
  const score = job.overallScore ?? job.matchScore;
  const thresholdNote =
    score !== null
      ? `Match score ${score}% — below your ${threshold}% threshold`
      : null;

  if (isJobNonMatch(job, threshold)) {
    const fallback = job.applyEmail
      ? score !== null
        ? thresholdNote ?? `Skipped (score ${score}%)`
        : "Skipped (reason unavailable)"
      : "No apply email";

    return {
      label: "No match reason",
      reason: reason || fallback,
      thresholdNote: reason && thresholdNote ? thresholdNote : null,
    };
  }

  return { label: "Match reason", reason, thresholdNote: null };
}
