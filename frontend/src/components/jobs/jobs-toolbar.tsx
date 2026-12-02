import { Link } from "@tanstack/react-router";
import { Grid, List, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useJobsUrlState } from "@/hooks/use-jobs-url-state";
import { useJobsQuery } from "@/hooks/use-jobs";
import { setSearchQuery, setViewMode, uiStore } from "@/store/ui-store";
import { useStore } from "@tanstack/react-store";
import type { JobStatusFilter } from "@/types";

const FILTERS: JobStatusFilter[] = ["ALL", "NEW", "PENDING", "APPLIED", "SKIPPED", "FAILED"];

export function JobsToolbar() {
  const { status } = useJobsUrlState();
  const { refetch, isFetching } = useJobsQuery(status);
  const searchQuery = useStore(uiStore, (s) => s.searchQuery);
  const viewMode = useStore(uiStore, (s) => s.viewMode);

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-xl border border-border bg-card/40 p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            to="/"
            from="/"
            preload="intent"
            search={(prev) => ({ ...prev, status: filter })}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              status === filter
                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                : "bg-card/80 text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {filter}
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-64">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search roles, companies..."
            className="w-full rounded-lg border border-border bg-muted ps-8 pe-3 py-1.5 text-xs text-foreground outline-none focus:border-ring transition"
          />
        </div>

        <div className="flex items-center rounded-lg border border-border bg-muted p-0.5">
          <Button
            type="button"
            variant={viewMode === "grid" ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            aria-label="Grid View"
            title="Grid View"
          >
            <Grid className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant={viewMode === "table" ? "default" : "ghost"}
            size="icon-sm"
            onClick={() => setViewMode("table")}
            aria-pressed={viewMode === "table"}
            aria-label="Table View"
            title="Table View"
          >
            <List className="h-3.5 w-3.5" />
          </Button>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>
    </div>
  );
}
