import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import {
  AlertTriangle,
  Building2,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Lock,
  Mail,
  MapPin,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "@/lib/toast";
import { FitBadge } from "@/components/jobs/fit-badge";
import { SimulateJobModal } from "@/components/jobs/simulate-job-modal";
import { StatusBadge } from "@/components/jobs/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FloatingSheet, RiseTitle, ScoreGauge } from "@/components/ui/motion-primitives";
import { BorderBeam } from "@/components/ui/spaceship";
import { Textarea } from "@/components/ui/textarea";
import { useApplicationsQuery, useSendApplicationMutation } from "@/hooks/use-applications";
import { useJobsUrlState } from "@/hooks/use-jobs-url-state";
import { useProfilePreferencesQuery } from "@/hooks/use-profile";
import { useResumeView } from "@/hooks/use-resumes";
import { fetchJobsPage } from "@/lib/api";
import { getJobFit, isStatusLocked } from "@/lib/job-fit";
import { getJobMatchInsight } from "@/lib/job-match";
import { formatJobSource } from "@/lib/job-source";
import type { Job, JobStatusFilter } from "@/types";

const STATUS_TABS: { value: JobStatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPLIED", label: "Applied" },
  { value: "SKIPPED", label: "Skipped" },
];

export function JobsPage() {
  const { status, job: selectedJobId, setStatus, openJob, closeJob } = useJobsUrlState();
  const { activeResume } = useResumeView();
  const { data: prefs } = useProfilePreferencesQuery();
  const minMatchScore = prefs?.minMatchScore ?? 60;

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [hideNoise, setHideNoise] = useState(true);
  const [simulateOpen, setSimulateOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const jobsQuery = useQuery({
    queryKey: ["jobs", "paginated", page, status, debouncedSearch, hideNoise],
    queryFn: () =>
      fetchJobsPage({
        page,
        limit: 12,
        status,
        search: debouncedSearch,
        hideNoise,
      }),
    staleTime: 15_000,
  });

  const jobs = jobsQuery.data?.jobs ?? [];
  const totalPages = jobsQuery.data?.totalPages ?? Math.max(1, Math.ceil((jobsQuery.data?.total ?? jobs.length) / 12));

  const activeJob =
    jobs.find((j) => j.id === selectedJobId) ?? (jobs.length > 0 ? jobs[0] : null);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <RiseTitle text="Jobs Feed" className="text-2xl font-semibold text-foreground" />
          <p className="text-sm text-muted-foreground">
            Gemini-scored opportunities with skill breakdown, scam detection, and tailored outreach.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => setSimulateOpen(true)}
          className="inline-flex items-center gap-1.5"
        >
          <Sparkles className="size-3.5" aria-hidden="true" />
          Test / Simulate Job
        </Button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
          {STATUS_TABS.map((tab) => {
            const active = status === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="jobs-status-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search
              className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search role, company, skill..."
              className="h-9 ps-8 text-xs"
            />
          </div>

          <Button
            type="button"
            variant={hideNoise ? "outline" : "secondary"}
            size="sm"
            onClick={() => {
              setHideNoise((v) => !v);
              setPage(1);
            }}
            className="inline-flex items-center gap-1.5 text-xs"
          >
            <EyeOff className="size-3.5" aria-hidden="true" />
            {hideNoise ? "Noise Hidden" : "Showing All"}
          </Button>
        </div>
      </div>

      {/* Master-Detail Split Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Compact Scrollable Feed */}
        <div className="lg:col-span-5 space-y-3">
          {jobsQuery.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-28 animate-pulse rounded-xl border border-border bg-card"
                />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center space-y-2">
              <p className="text-sm font-medium text-foreground">No jobs match your filters</p>
              <p className="text-xs text-muted-foreground">
                Try clearing search or toggling the noise filter.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {jobs.map((job) => {
                const selected = activeJob?.id === job.id;
                const score = job.overallScore ?? job.matchScore;
                const scamFlagged = job.isSuspectedScam || (job.scamRiskScore ?? 0) >= 40;
                return (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => openJob(job.id)}
                    className={`w-full text-start rounded-xl border p-4 transition-colors cursor-pointer space-y-2 ${
                      selected
                        ? "border-primary bg-card shadow-2xs"
                        : "border-border bg-card/60 hover:bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {job.title ?? "Untitled Role"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {job.companyName ?? "Unknown Company"}
                          {job.locationCity || job.location
                            ? ` • ${job.locationCity ?? job.location}`
                            : ""}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                        {score !== null ? `${score}%` : "—"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={job.status} />
                      {scamFlagged ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                          <AlertTriangle className="size-2.5" aria-hidden="true" />
                          Scam Risk
                        </span>
                      ) : (
                        <FitBadge job={job} activeResume={activeResume} minMatchScore={minMatchScore} />
                      )}
                      <span
                        title={formatJobSource(job)}
                        className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                      >
                        {formatJobSource(job)}
                      </span>
                      {job.rawImageUrl && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                          <ImageIcon className="size-2.5" aria-hidden="true" />
                          Flyer
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-3.5" aria-hidden="true" />
              Prev
            </Button>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Right: Sticky Detail Inspection Panel (Desktop lg+) */}
        <div className="hidden lg:block lg:col-span-7 lg:sticky lg:top-20">
          {activeJob ? (
            <JobDetailPanel key={activeJob.id} job={activeJob} minMatchScore={minMatchScore} />
          ) : (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              Select a job from the feed to inspect AI scoring and send an application.
            </div>
          )}
        </div>
      </div>

      {/* Mobile Detail Drawer (< lg) */}
      <div className="lg:hidden">
        <FloatingSheet
          open={Boolean(selectedJobId && activeJob)}
          onOpenChange={(open) => {
            if (!open) closeJob();
          }}
          title={activeJob?.title ?? "Job Details"}
        >
          {activeJob && (
            <JobDetailPanel key={activeJob.id} job={activeJob} minMatchScore={minMatchScore} />
          )}
        </FloatingSheet>
      </div>

      <SimulateJobModal
        open={simulateOpen}
        onOpenChange={setSimulateOpen}
        onSimulated={(newId) => openJob(newId)}
      />
    </div>
  );
}

function JobDetailPanel({ job, minMatchScore }: { job: Job; minMatchScore: number }) {
  const { data: applications } = useApplicationsQuery();
  const { activeResume } = useResumeView();
  const mutation = useSendApplicationMutation();

  const [subject, setSubject] = useState(
    job.tailoredEmailSubject ||
      `Application for ${job.title ?? "Developer Role"}${job.companyName ? ` - ${job.companyName}` : ""}`,
  );
  const [body, setBody] = useState(
    job.tailoredEmailBody ||
      `Hi Hiring Team,\n\nI am writing to express my interest in the ${job.title ?? "Developer"} position at ${job.companyName ?? "your company"}.\n\nPlease find my resume attached.\n\nBest regards`,
  );

  const insight = getJobMatchInsight(job, minMatchScore);
  const fit = getJobFit(job, activeResume, minMatchScore);
  const scamBlocked = Boolean(job.isSuspectedScam) || (job.scamRiskScore ?? 0) >= 40;
  const sendLocked = fit.locked || isStatusLocked(job) || scamBlocked;
  const sentApplication = applications?.find(
    (app) => app.jobId === job.id && app.status === "SENT",
  );
  const alreadySent = Boolean(sentApplication) || job.status === "APPLIED";
  const canSend =
    Boolean(job.applyEmail) &&
    Boolean(activeResume) &&
    !alreadySent &&
    !sendLocked &&
    !mutation.isPending;

  const score = job.overallScore ?? job.matchScore;
  const sourceLabel = formatJobSource(job);

  return (
    <div className="relative rounded-xl border border-border bg-card p-6 space-y-5">
      <BorderBeam active={!scamBlocked && (score ?? 0) >= minMatchScore} />
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1.5 min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {job.title ?? "Untitled Role"}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Building2 className="size-3.5" aria-hidden="true" />
              {job.companyName ?? "Unknown Company"}
            </span>
            {(job.locationCity || job.location || job.workMode) && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] text-foreground">
                <MapPin className="size-3" aria-hidden="true" />
                {job.locationCity ?? job.location ?? "Location"}
                {job.workMode ? ` • ${job.workMode}` : ""}
                {job.locationMatchPassed === false && (
                  <span className="ms-1 text-destructive">(Mismatch)</span>
                )}
              </span>
            )}
            <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px]">
              {sourceLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ScoreGauge score={score} />
        </div>
      </div>

      {/* Scam Warning */}
      {scamBlocked && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive space-y-1.5">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            Suspected Scam ({job.scamRiskScore ?? 0}% risk) — Apply Disabled
          </p>
          {job.scamFlags && job.scamFlags.length > 0 && (
            <ul className="list-disc ps-5 space-y-0.5 text-[11px]">
              {job.scamFlags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Flyer Image Preview */}
      {job.rawImageUrl && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Job Flyer Preview</p>
          <img
            src={job.rawImageUrl}
            alt={`Flyer for ${job.title ?? "job"}`}
            className="max-h-64 w-full rounded-lg border border-border bg-background object-contain"
          />
        </div>
      )}

      {/* Score Reasoning */}
      {(job.scoreReasoning || insight.reason) && (
        <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-1">
          <p className="text-xs font-semibold text-foreground">{insight.label}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {job.scoreReasoning ?? insight.reason}
          </p>
        </div>
      )}

      {/* Skill Breakdown */}
      {(job.matchedSkills?.length || job.missingSkills?.length) ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Matched Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {job.matchedSkills?.length ? (
                job.matchedSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-medium text-success"
                  >
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground">None</span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/50 p-3.5 space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Missing Skills</p>
            <div className="flex flex-wrap gap-1.5">
              {job.missingSkills?.length ? (
                job.missingSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-warning/15 px-2.5 py-0.5 text-[11px] font-medium text-warning-foreground dark:text-warning"
                  >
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

      {/* Editable Tailored Cover Email */}
      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
            <Mail className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="shrink-0">To:</span>
            <span className="truncate font-mono text-foreground">
              {job.applyEmail ?? "No apply email"}
            </span>
          </span>
          {activeResume && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-[11px]">
              <FileText className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{activeResume.filename}</span>
            </span>
          )}
        </div>

        <Input
          value={subject}
          disabled={alreadySent}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Email subject"
          className="text-xs"
        />

        <Textarea
          rows={6}
          value={body}
          disabled={alreadySent}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Cover email body..."
          className="text-xs leading-relaxed"
        />

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            disabled={!canSend}
            onClick={() =>
              mutation.mutate(
                { jobId: job.id, subject, body },
                {
                  onSuccess: () => toast.success("Application sent"),
                  onError: (err) =>
                    toast.error(err instanceof Error ? err.message : "Failed to send"),
                },
              )
            }
            className="inline-flex items-center gap-1.5"
          >
            {alreadySent ? (
              <>
                <Lock className="size-3.5" aria-hidden="true" />
                Applied
              </>
            ) : scamBlocked || fit.locked ? (
              <>
                <Lock className="size-3.5" aria-hidden="true" />
                Apply Locked
              </>
            ) : (
              <>
                <Send className="size-3.5" aria-hidden="true" />
                {mutation.isPending ? "Sending..." : "Approve & Send"}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
