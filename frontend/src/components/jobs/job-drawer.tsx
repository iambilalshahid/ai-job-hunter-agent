import { Link } from "@tanstack/react-router";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  ExternalLink,
  FileText,
  Lock,
  Mail,
  MapPin,
  Send,
  X,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useApplicationsQuery, useSendApplicationMutation } from "@/hooks/use-applications";
import { useJobQuery } from "@/hooks/use-jobs";
import { useJobsUrlState } from "@/hooks/use-jobs-url-state";
import { useResumeView } from "@/hooks/use-resumes";
import { resumeFileUrl } from "@/lib/api";
import { getJobFit, isStatusLocked } from "@/lib/job-fit";
import { getJobMatchInsight } from "@/lib/job-match";
import type { Job } from "@/types";
import { FitBadge } from "./fit-badge";
import { StatusBadge } from "./status-badge";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function JobDrawer() {
  const { job: jobId, closeJob } = useJobsUrlState();
  const open = jobId !== undefined;
  const query = useJobQuery(jobId ?? 0, open);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) closeJob();
      }}
    >
      {open && (
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <DialogPrimitive.Content className="fixed inset-y-0 end-0 z-50 flex w-full max-w-xl flex-col border-s border-border bg-background shadow-2xl outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0">
            {query.isLoading && <DrawerSkeleton />}
            {!query.isLoading && query.isError && (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <p className="text-sm font-medium text-foreground">Could not load this job</p>
                <p className="text-xs text-destructive">
                  {query.error instanceof Error ? query.error.message : "Unknown error"}
                </p>
                <Button type="button" variant="outline" size="sm" onClick={closeJob}>
                  Close
                </Button>
              </div>
            )}
            {query.data && <JobDrawerContent key={query.data.id} job={query.data} onClose={closeJob} />}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      )}
    </DialogPrimitive.Root>
  );
}

function JobDrawerContent({ job, onClose }: { job: Job; onClose: () => void }) {
  const { data: applications } = useApplicationsQuery();
  const { activeResume } = useResumeView();
  const mutation = useSendApplicationMutation();

  const [subject, setSubject] = useState(
    job.tailoredEmailSubject ||
      `Application for ${job.title ?? "Developer Role"}${job.companyName ? ` - ${job.companyName}` : ""}`,
  );
  const [body, setBody] = useState(
    job.tailoredEmailBody ||
      `Hi Hiring Team,\n\nI am writing to express my strong interest in the ${job.title ?? "Developer"} position at ${job.companyName ?? "your company"}.\n\nPlease find my resume attached.\n\nBest regards,\nBilal Shahid`,
  );

  const insight = getJobMatchInsight(job);
  const fit = getJobFit(job, activeResume);
  const sendLocked = fit.locked || isStatusLocked(job);
  const sentApplication = applications?.find(
    (application) => application.jobId === job.id && application.status === "SENT",
  );
  const alreadySent = Boolean(sentApplication) || job.status === "APPLIED";
  const canSend =
    Boolean(job.applyEmail) && Boolean(activeResume) && !alreadySent && !sendLocked && !mutation.isPending;

  return (
    <>
      <div className="flex items-start justify-between gap-4 border-b border-border p-5">
        <div className="min-w-0 space-y-2">
          <DialogPrimitive.Title className="text-base font-semibold leading-snug text-foreground">
            {job.title ?? "Untitled Role"}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description asChild>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                {job.companyName ?? "Unknown Company"}
              </span>
              {job.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {job.location}
                </span>
              )}
            </div>
          </DialogPrimitive.Description>
        </div>
        <DialogPrimitive.Close asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Close job drawer">
            <X className="h-4 w-4" />
          </Button>
        </DialogPrimitive.Close>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={job.status} />
          {job.isSuspectedScam ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/15 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Suspected Scam ({job.scamRiskScore ?? 0}% risk)
            </span>
          ) : (
            <FitBadge job={job} activeResume={activeResume} showUnscored />
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
            {(job.overallScore ?? job.matchScore) !== null
              ? `${job.overallScore ?? job.matchScore}% score`
              : "Not scored"}
          </span>
          {(job.locationCity || job.workMode) && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] text-foreground">
              {job.locationCity ?? job.location}
              {job.workMode ? ` • ${job.workMode}` : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CalendarDays className="h-3 w-3" aria-hidden="true" />
            Posted {formatDate(job.createdAt)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-card/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Apply email</p>
            <p className="mt-1 break-all font-mono text-xs text-foreground">
              {job.applyEmail ?? "No apply email found"}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Active CV</p>
            {activeResume ? (
              <a
                href={resumeFileUrl(activeResume.id)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-foreground underline underline-offset-2"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-40 truncate">{activeResume.filename}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                No active CV.{" "}
                <Link to="/resumes" className="underline underline-offset-2">
                  Upload one
                </Link>{" "}
                before sending.
              </p>
            )}
          </div>
        </div>

        {job.isSuspectedScam && (
          <div className="space-y-1.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <h3 className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Suspected Scam — Apply Disabled
            </h3>
            {job.scamFlags && job.scamFlags.length > 0 && (
              <ul className="list-disc ps-5 space-y-0.5 text-[11px]">
                {job.scamFlags.map((flag) => (
                  <li key={flag}>{flag}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {job.rawImageUrl && (
          <div className="space-y-2 rounded-xl border border-border bg-card/50 p-3">
            <h3 className="text-xs font-semibold text-foreground">Job Flyer Preview</h3>
            <img
              src={job.rawImageUrl}
              alt={`Job flyer for ${job.title ?? "role"}`}
              className="max-h-72 w-full rounded-lg border border-border object-contain bg-background"
            />
          </div>
        )}

        {(job.matchedSkills?.length || job.missingSkills?.length) ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card/50 p-3 space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Matched Skills</p>
              <div className="flex flex-wrap gap-1">
                {job.matchedSkills && job.matchedSkills.length > 0 ? (
                  job.matchedSkills.map((s) => (
                    <span key={s} className="rounded bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">None</span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card/50 p-3 space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Missing Skills</p>
              <div className="flex flex-wrap gap-1">
                {job.missingSkills && job.missingSkills.length > 0 ? (
                  job.missingSkills.map((s) => (
                    <span key={s} className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">None</span>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {(job.scoreReasoning || insight.reason) && (
          <div className="space-y-1.5 rounded-xl border border-border bg-muted/50 p-3">
            <h3 className="text-xs font-semibold text-foreground">{insight.label}</h3>
            <p className="text-xs leading-relaxed text-foreground">{job.scoreReasoning ?? insight.reason}</p>
            {insight.thresholdNote && (
              <p className="text-[11px] text-muted-foreground">{insight.thresholdNote}</p>
            )}
          </div>
        )}

        {alreadySent && (
          <div className="flex items-start gap-2 rounded-xl border border-success/20 bg-success/10 p-3 text-xs text-success">
            <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              Application already sent
              {sentApplication?.sentAt ? ` on ${formatDate(sentApplication.sentAt)}` : ""}. Sending
              is locked for this job.
            </p>
          </div>
        )}

        {!alreadySent && fit.locked && (
          <div className="flex items-start gap-2 rounded-xl border border-border bg-muted p-3 text-xs text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>Not a fit for your resume. Apply is locked because match score is below 60%.</p>
          </div>
        )}

        {!job.applyEmail && (
          <div className="flex items-start gap-2 rounded-xl border border-border bg-muted p-3 text-xs text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>This job has no apply email, so it cannot be sent.</p>
          </div>
        )}

        <div className="space-y-3.5">
          <div>
            <label htmlFor={`job-subject-${job.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
              Subject
            </label>
            <Input
              id={`job-subject-${job.id}`}
              value={subject}
              disabled={alreadySent}
              onChange={(event) => setSubject(event.target.value)}
              className="w-full rounded-lg border border-border bg-muted px-3.5 py-2 text-xs text-foreground outline-none transition focus:border-ring"
            />
          </div>

          <div>
            <label htmlFor={`job-body-${job.id}`} className="mb-1 block text-xs font-medium text-muted-foreground">
              Cover note / email body
            </label>
            <Textarea
              id={`job-body-${job.id}`}
              rows={8}
              value={body}
              disabled={alreadySent}
              onChange={(event) => setBody(event.target.value)}
              className="w-full rounded-lg border border-border bg-muted px-3.5 py-2 font-sans text-xs leading-relaxed text-foreground outline-none transition focus:border-ring"
            />
          </div>

          {mutation.error && (
            <p className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
              {mutation.error.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border p-4">
        <p className="text-[11px] text-muted-foreground">
          {activeResume ? "Active CV is attached to this send." : "Attach an active CV to send."}
        </p>
        <Button
          type="button"
          disabled={!canSend}
          onClick={() => mutation.mutate({ jobId: job.id, subject, body }, { onSuccess: onClose })}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-50"
        >
          {alreadySent ? (
            <>
              <Lock className="h-3.5 w-3.5" /> Applied
            </>
          ) : fit.locked ? (
            <>
              <Lock className="h-3.5 w-3.5" /> Apply locked
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" />
              {mutation.isPending ? "Sending..." : "Send application"}
            </>
          )}
        </Button>
      </div>
    </>
  );
}

function DrawerSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-4 p-5" aria-busy="true">
      <div className="flex items-center justify-between">
        <div className="h-5 w-56 animate-pulse rounded bg-muted" />
        <div className="h-8 w-8 animate-pulse rounded bg-muted" />
      </div>
      <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-40 w-full animate-pulse rounded-xl bg-muted" />
      <span className="sr-only">Loading job details</span>
    </div>
  );
}
