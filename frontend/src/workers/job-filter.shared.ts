import type {Job} from "../types/job";

/** Pure transform shared by the worker and the no-worker fallback. */
export function filterAndSortJobs(jobs: Job[], query: string): Job[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = terms.length
    ? jobs.filter((job) => {
        const haystack = [
          job.title,
          job.companyName,
          job.location,
          job.applyEmail,
          job.matchReason,
          job.rawText,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
    : [...jobs];

  return filtered.sort((a, b) => {
    const byDate = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (byDate !== 0) return byDate;
    return (b.matchScore ?? -1) - (a.matchScore ?? -1);
  });
}
