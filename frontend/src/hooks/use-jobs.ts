import {useMemo} from "react";
import {useQuery, useQueryClient} from "@tanstack/react-query";
import {useStore} from "@tanstack/react-store";
import {jobsOptions, jobOptions, queryKeys} from "@/lib/query-options";
import {setSearchQuery, uiStore} from "@/store/ui-store";
import type {JobStatusFilter} from "@/types";
import {EMPTY_JOBS, useJobFilterWorker} from "./use-job-filter-worker";
import {useJobsUrlState} from "./use-jobs-url-state";

export function useJobsQuery(status: JobStatusFilter) {
  return useQuery(jobsOptions(status));
}

export function useJobQuery(id: number, enabled = true) {
  return useQuery({...jobOptions(id), enabled: enabled && Number.isFinite(id) && id > 0});
}

export function useRefreshJobs() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({queryKey: queryKeys.allJobs});
}

/** Query + ephemeral search text; filtering/sorting runs in a Web Worker. */
export function useJobsView() {
  const {status} = useJobsUrlState();
  const query = useJobsQuery(status);
  const searchQuery = useStore(uiStore, (s) => s.searchQuery);
  const jobs = query.data ?? EMPTY_JOBS;
  const filteredJobs = useJobFilterWorker(jobs, searchQuery);

  const counts = useMemo(
    () => ({
      total: jobs.length,
      pending: jobs.filter((job) => job.status === "PENDING").length,
      applied: jobs.filter((job) => job.status === "APPLIED").length,
      skipped: jobs.filter((job) => job.status === "SKIPPED").length,
    }),
    [jobs],
  );

  return {
    ...query,
    jobs: filteredJobs,
    counts,
    searchQuery,
    setSearchQuery,
  };
}
