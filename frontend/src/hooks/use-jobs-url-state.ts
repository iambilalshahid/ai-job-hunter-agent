import { useNavigate, useSearch } from "@tanstack/react-router";
import type { JobStatusFilter } from "@/types";

/** Shareable jobs UI state is the URL: `?status=PENDING&job=12`. */
export function useJobsUrlState() {
  const { status, job, apply } = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });

  return {
    status,
    /** `apply` is the pre-drawer deep link; both resolve to the same drawer. */
    job: job ?? apply,
    setStatus: (next: JobStatusFilter) =>
      navigate({ search: (prev) => ({ ...prev, status: next }), replace: true }),
    openJob: (jobId: number) =>
      navigate({ search: (prev) => ({ ...prev, job: jobId, apply: undefined }) }),
    closeJob: () =>
      navigate({ search: (prev) => ({ ...prev, job: undefined, apply: undefined }), replace: true }),
  };
}
