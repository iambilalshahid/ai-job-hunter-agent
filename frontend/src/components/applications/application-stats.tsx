import { motion } from "motion/react";
import { useMemo } from "react";
import Skeleton from "react-loading-skeleton";
import { EXPO } from "@/components/ui/motion-primitives";
import { useApplicationsQuery } from "@/hooks/use-applications";

export function ApplicationStats() {
  const { data: apps = [], isLoading } = useApplicationsQuery();

  const dailyBuckets = useMemo(() => {
    const days: { label: string; key: string; count: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      days.push({ label, key, count: 0 });
    }
    for (const app of apps) {
      if (!app.sentAt) continue;
      const key = new Date(app.sentAt).toISOString().slice(0, 10);
      const bucket = days.find((d) => d.key === key);
      if (bucket) bucket.count += 1;
    }
    return days;
  }, [apps]);

  const maxCount = Math.max(1, ...dailyBuckets.map((d) => d.count));
  const sentCount = apps.filter((a) => a.status === "SENT").length;
  const failedCount = apps.filter((a) => a.status === "FAILED").length;
  const total = apps.length || 1;
  const sentPct = Math.round((sentCount / total) * 100);
  const failedPct = Math.round((failedCount / total) * 100);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Skeleton height={160} className="rounded-2xl lg:col-span-7" />
        <Skeleton height={160} className="rounded-2xl lg:col-span-5" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* 7-Day Outreach Activity */}
      <section className="cb-pane rounded-2xl p-5 lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              7-Day Outreach Activity
            </h2>
            <p className="text-xs text-muted-foreground">Applications sent per day</p>
          </div>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {apps.length} total
          </span>
        </div>

        <div className="flex h-28 items-end justify-between gap-2 pt-2">
          {dailyBuckets.map((bucket, idx) => {
            const heightPct = Math.max(8, Math.round((bucket.count / maxCount) * 100));
            return (
              <div key={bucket.key} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {bucket.count}
                </span>
                <div className="flex h-16 w-full items-end justify-center rounded-md bg-muted/40 p-1">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ duration: 0.5, delay: idx * 0.04, ease: EXPO }}
                    className={`w-full max-w-6 rounded-sm ${
                      bucket.count > 0 ? "bg-primary" : "bg-muted-foreground/20"
                    }`}
                  />
                </div>
                <span className="text-[11px] text-muted-foreground">{bucket.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Delivery Breakdown */}
      <section className="cb-pane rounded-2xl p-5 lg:col-span-5 flex flex-col justify-between space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Delivery Breakdown
            </h2>
            <p className="text-xs text-muted-foreground">Sent vs. Failed ratio</p>
          </div>
          <span className="font-mono text-lg font-bold tabular-nums text-foreground">
            {apps.length > 0 ? `${sentPct}%` : "—"}
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
            {sentPct > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${sentPct}%` }}
                transition={{ duration: 0.6, ease: EXPO }}
                className="h-full bg-success"
              />
            )}
            {failedPct > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${failedPct}%` }}
                transition={{ duration: 0.6, delay: 0.1, ease: EXPO }}
                className="h-full bg-destructive"
              />
            )}
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full bg-success" aria-hidden="true" />
              Sent <strong className="font-mono tabular-nums text-foreground">{sentCount}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
              Failed{" "}
              <strong className="font-mono tabular-nums text-foreground">{failedCount}</strong>
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
