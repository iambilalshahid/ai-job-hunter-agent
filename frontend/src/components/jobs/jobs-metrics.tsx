import Skeleton from "react-loading-skeleton";
import { AlertCircle, CheckCircle2, Clock, Layers } from "lucide-react";
import { useJobsView } from "@/hooks/use-jobs";
import { useI18n } from "@/i18n";

export function JobsMetrics() {
  const { isLoading, counts } = useJobsView();
  const { t } = useI18n();

  const value = (count: number) =>
    isLoading ? <Skeleton width={40} height={28} /> : count;

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12">
      <div className="rounded-xl border border-border bg-card/40 p-4 lg:col-span-3">
        <div className="flex items-center justify-between text-muted-foreground text-xs">
          <span>{t.kpis.totalJobs}</span>
          <Layers className="size-4" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {value(counts.total)}
        </div>
      </div>

      <div className="rounded-xl border border-primary/30 bg-card/40 p-4 lg:col-span-4">
        <div className="flex items-center justify-between text-warning text-xs">
          <span>{t.kpis.readyToApply}</span>
          <Clock className="size-4" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {value(counts.pending)}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card/40 p-4 lg:col-span-3">
        <div className="flex items-center justify-between text-success text-xs">
          <span>{t.kpis.applied}</span>
          <CheckCircle2 className="size-4" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {value(counts.applied)}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card/40 p-4 lg:col-span-2">
        <div className="flex items-center justify-between text-muted-foreground text-xs">
          <span>{t.statuses.SKIPPED}</span>
          <AlertCircle className="size-4" aria-hidden="true" />
        </div>
        <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          {value(counts.skipped)}
        </div>
      </div>
    </div>
  );
}
