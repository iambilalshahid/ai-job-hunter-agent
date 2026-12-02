import { useMemo } from "react";
import { AlertTriangle, Building2, CalendarDays, Eye, Image as ImageIcon, Lock, Mail, MailCheck } from "lucide-react";
import { useApplicationsQuery } from "@/hooks/use-applications";
import { useJobsUrlState } from "@/hooks/use-jobs-url-state";
import { useJobsView } from "@/hooks/use-jobs";
import { useResumeView } from "@/hooks/use-resumes";
import { getJobFit, isStatusLocked } from "@/lib/job-fit";
import { getJobMatchInsight } from "@/lib/job-match";
import type { Job, ResumeMeta } from "@/types";
import { FitBadge } from "./fit-badge";
import { StatusBadge } from "./status-badge";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      });
}

export function JobsCards() {
  const { jobs } = useJobsView();
  const { data: applications } = useApplicationsQuery();
  const { activeResume } = useResumeView();
  const { openJob } = useJobsUrlState();

  // Map each jobId to its most recent SENT application's sentAt date
  const sentDateMap = useMemo(() => {
    const map = new Map<number, string>();
    if (!applications) return map;

    // Filter only SENT applications that have a sentAt timestamp
    const sentApps = applications.filter((app) => app.status === "SENT" && app.sentAt);
    // Sort descending by sentAt so the latest is chosen
    sentApps.sort((a, b) => new Date(b.sentAt!).getTime() - new Date(a.sentAt!).getTime());

    for (const app of sentApps) {
      if (!map.has(app.jobId) && app.sentAt) {
        map.set(app.jobId, app.sentAt);
      }
    }
    return map;
  }, [applications]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {jobs.map((job: Job) => (
        <JobCard
          key={job.id}
          job={job}
          sentAt={sentDateMap.get(job.id)}
          activeResume={activeResume}
          onOpen={openJob}
        />
      ))}
    </div>
  );
}

function JobCard({
  job,
  sentAt,
  activeResume,
  onOpen,
}: {
  job: Job;
  sentAt?: string;
  activeResume?: ResumeMeta | null;
  onOpen: (jobId: number) => void;
}) {
  const insight = getJobMatchInsight(job);
  const fit = getJobFit(job, activeResume);
  const sendLocked = fit.locked || isStatusLocked(job);

  // If APPLIED and has sentAt, show "Sent <date>"; otherwise "Posted <date>"
  const isAppliedWithSentDate = job.status === "APPLIED" && Boolean(sentAt);
  const dateLabel = isAppliedWithSentDate ? "Sent" : "Posted";
  const dateValue = isAppliedWithSentDate && sentAt ? formatDate(sentAt) : formatDate(job.createdAt);
  const displayScore = job.overallScore ?? job.matchScore;
  const locationDisplay = job.locationCity || job.location;

  return (
    <div
      onClick={() => onOpen(job.id)}
      className="cursor-pointer rounded-xl border border-border bg-card/40 p-5 space-y-4 hover:border-primary/40 transition flex flex-col justify-between"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground text-sm line-clamp-1">
              {job.title ?? "Untitled Role"}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
              <Building2 className="h-3 w-3 text-muted-foreground" />
              <span>{job.companyName ?? "Unknown Company"}</span>
              {locationDisplay && (
                <>
                  <span className="text-muted-foreground">•</span>
                  <span>{locationDisplay}</span>
                </>
              )}
              {job.workMode && (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                  {job.workMode}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <StatusBadge status={job.status} />
            {job.isSuspectedScam ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                Suspected Scam
              </span>
            ) : (
              <FitBadge job={job} activeResume={activeResume} />
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground text-start">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
            {dateLabel} {dateValue}
          </span>
          {job.rawImageUrl && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary">
              <ImageIcon className="h-3 w-3" aria-hidden="true" /> Flyer
            </span>
          )}
        </div>

        {job.isSuspectedScam && job.scamFlags && job.scamFlags.length > 0 && (
          <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-2.5 text-xs text-destructive space-y-1">
            <p className="font-semibold text-[11px]">Scam flags ({job.scamRiskScore ?? 0}% risk):</p>
            <p className="line-clamp-2 text-[11px]">{job.scamFlags.join(" • ")}</p>
          </div>
        )}

        {(job.matchedSkills?.length || job.missingSkills?.length) ? (
          <div className="flex flex-wrap gap-1">
            {job.matchedSkills?.slice(0, 3).map((skill) => (
              <span
                key={`m-${skill}`}
                className="rounded border border-success/20 bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success"
              >
                +{skill}
              </span>
            ))}
            {job.missingSkills?.slice(0, 2).map((skill) => (
              <span
                key={`x-${skill}`}
                className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
              >
                -{skill}
              </span>
            ))}
          </div>
        ) : null}

        {(job.scoreReasoning || insight.reason) && (
          <div className="text-xs text-muted-foreground bg-muted/50 p-2.5 rounded-lg border border-border space-y-1">
            <p className="line-clamp-2">
              <span className="font-medium text-foreground/80">{insight.label}: </span>
              {job.scoreReasoning ?? insight.reason}
            </p>
            {insight.thresholdNote && (
              <p className="line-clamp-1 text-[11px] text-muted-foreground">{insight.thresholdNote}</p>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">Score:</span>
          <span className="font-mono text-xs font-bold text-foreground">
            {displayScore !== null ? `${displayScore}%` : "—"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(job.id);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1.5 text-[11px] font-medium text-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Eye className="h-3.5 w-3.5" /> View
          </button>
          {job.applyEmail && !sendLocked ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onOpen(job.id);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
            >
              <Mail className="h-3.5 w-3.5" /> Apply
            </button>
          ) : (
            <span
              title={fit.kind === "not-fit" ? "Apply is locked because the match score is below 60" : undefined}
              className="inline-flex max-w-[140px] items-center gap-1 truncate text-[11px] font-medium text-muted-foreground"
            >
              {job.status === "APPLIED" ? (
                <>
                  <MailCheck className="h-3.5 w-3.5 shrink-0" /> Applied
                </>
              ) : sendLocked ? (
                <>
                  <Lock className="h-3.5 w-3.5 shrink-0" /> Apply locked
                </>
              ) : (
                <span className="font-mono">No email</span>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
