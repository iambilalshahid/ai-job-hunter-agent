import { queryOptions } from "@tanstack/react-query";
import {
  fetchApplications,
  fetchHealth,
  fetchJobs,
  fetchProfilePreferences,
  fetchResumes,
  fetchWhatsappStatus,
  getJob,
} from "@/lib/api";
import type { JobStatusFilter } from "@/types";

export const queryKeys = {
  health: ["health"] as const,
  allJobs: ["jobs"] as const,
  jobs: (status: JobStatusFilter) => ["jobs", status] as const,
  job: (id: number) => ["jobs", "detail", id] as const,
  applications: ["applications"] as const,
  whatsappStatus: ["whatsapp-status"] as const,
  resumes: ["resumes"] as const,
  profilePreferences: ["profile-preferences"] as const,
};

export const healthOptions = queryOptions({
  queryKey: queryKeys.health,
  queryFn: fetchHealth,
  staleTime: 30_000,
  retry: false,
});

export const jobsOptions = (status: JobStatusFilter) =>
  queryOptions({
    queryKey: queryKeys.jobs(status),
    queryFn: () => fetchJobs(status),
    staleTime: 30_000,
  });

export const jobOptions = (id: number) =>
  queryOptions({
    queryKey: queryKeys.job(id),
    queryFn: () => getJob(id),
    staleTime: 30_000,
  });

export const applicationsOptions = queryOptions({
  queryKey: queryKeys.applications,
  queryFn: fetchApplications,
  staleTime: 30_000,
});

export const whatsappStatusOptions = queryOptions({
  queryKey: queryKeys.whatsappStatus,
  queryFn: fetchWhatsappStatus,
  staleTime: 1_000,
  refetchInterval: 3_000,
  retry: false,
});

export const resumesOptions = queryOptions({
  queryKey: queryKeys.resumes,
  queryFn: fetchResumes,
  staleTime: 30_000,
});

export const profilePreferencesOptions = queryOptions({
  queryKey: queryKeys.profilePreferences,
  queryFn: fetchProfilePreferences,
  staleTime: 30_000,
});
