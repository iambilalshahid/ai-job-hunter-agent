import { Lock, Sparkles, AlertCircle } from "lucide-react";
import { getJobFit } from "@/lib/job-fit";
import type { Job, ResumeMeta } from "@/types";

const TONE: Record<string, string> = {
  fit: "border-success/20 bg-success/15 text-success",
  "not-fit": "border-border bg-muted text-muted-foreground",
  "no-skills": "border-border bg-muted/60 text-muted-foreground",
  unscored: "border-border bg-muted text-muted-foreground",
};

export function FitBadge({
  job,
  activeResume,
  minMatchScore = 60,
  showUnscored = false,
}: {
  job: Job;
  activeResume?: ResumeMeta | null;
  minMatchScore?: number;
  showUnscored?: boolean;
}) {
  const fit = getJobFit(job, activeResume, minMatchScore);
  if (fit.kind === "unscored" && !showUnscored) return null;

  const Icon =
    fit.kind === "fit"
      ? Sparkles
      : fit.kind === "not-fit"
        ? Lock
        : fit.kind === "no-skills"
          ? AlertCircle
          : null;

  return (
    <span
      title={
        fit.kind === "not-fit"
          ? `Apply is locked because the match score is below ${minMatchScore}%`
          : fit.kind === "no-skills"
            ? "Active resume skills are empty; fit calculation unavailable"
            : undefined
      }
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TONE[fit.kind]}`}
    >
      {Icon && <Icon className="h-2.5 w-2.5" aria-hidden="true" />}
      {fit.label}
    </span>
  );
}
