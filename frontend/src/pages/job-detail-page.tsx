import { Link } from "@tanstack/react-router";
import { ArrowLeft, Building2, Clock, Mail, MapPin, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/jobs/status-badge";
import { useJobQuery } from "@/hooks/use-jobs";

export function JobDetailPage({ jobId }: { jobId: number }) {
  const { data: job, isLoading, isError, error } = useJobQuery(jobId);

  if (isLoading) {
    return <p className="text-xs text-muted-foreground">Loading job details...</p>;
  }
  if (isError || !job) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-xs text-destructive">
        {error?.message ?? "Job not found"}
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <Link
        to="/"
        preload="intent"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Jobs
      </Link>

      <div className="rounded-2xl border border-border bg-card/40 p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">{job.title ?? "Untitled Role"}</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                {job.companyName ?? "Unknown Company"}
              </span>
              {job.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                  {job.location}
                </span>
              )}
              {job.applyEmail && (
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                  {job.applyEmail}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                {new Date(job.createdAt).toLocaleString()}
              </span>
            </div>
          </div>
          <StatusBadge status={job.status} />
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-border bg-muted p-3 text-xs">
          <Sparkles className="h-4 w-4 text-success" />
          <span className="text-muted-foreground">Match score</span>
          <span className="font-mono font-bold text-foreground">
            {job.matchScore !== null ? `${job.matchScore}%` : "—"}
          </span>
        </div>

        {job.matchReason && (
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-muted-foreground">Match reason</h3>
            <p className="text-xs text-foreground leading-relaxed rounded-lg border border-border bg-muted/50 p-3">
              {job.matchReason}
            </p>
          </div>
        )}

        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold text-muted-foreground">Raw posting</h3>
          <pre className="whitespace-pre-wrap rounded-lg border border-border bg-muted/50 p-3 font-sans text-xs leading-relaxed text-foreground">
            {job.rawText}
          </pre>
        </div>
      </div>
    </div>
  );
}
