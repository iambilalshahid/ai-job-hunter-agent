import type {
  Application,
  HealthStatus,
  Job,
  JobStatusFilter,
  ProfilePreferences,
  ResumeMeta,
  ResumeSkillsResponse,
  ResumeStatusResponse,
  UpdateProfilePreferencesInput,
  WhatsAppStatus,
} from "@/types";

// Types live in `src/types/**`; re-exported here for consumers of the API module.
export type {
  Application,
  ApplicationStatus,
  HealthStatus,
  Job,
  JobStatus,
  JobStatusFilter,
  ProfilePreferences,
  ResumeMeta,
  ResumePreview,
  ResumeSkillsResponse,
  ResumeStatusResponse,
  UpdateProfilePreferencesInput,
  WhatsAppChannel,
  WhatsAppStatus,
} from "@/types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const WORKER_URL = import.meta.env.VITE_WORKER_URL ?? "http://localhost:4001";

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_URL}/api/health`);
  if (!res.ok) throw new Error(`Backend health check failed: ${res.status}`);
  return (await res.json()) as HealthStatus;
}

export interface JobsPageParams {
  page?: number;
  limit?: number;
  status?: JobStatusFilter;
  search?: string;
  hideNoise?: boolean;
}

export interface JobsPageResponse {
  items?: Job[];
  jobs?: Job[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export async function fetchJobsPage(params: JobsPageParams = {}): Promise<{
  jobs: Job[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.hideNoise !== undefined) qs.set("hideNoise", String(params.hideNoise));

  const query = qs.toString();
  const res = await fetch(`${API_URL}/api/jobs${query ? `?${query}` : ""}`);
  if (!res.ok) throw new Error(`Failed to fetch jobs: ${res.status}`);
  const data = (await res.json()) as JobsPageResponse;
  return {
    ...data,
    jobs: data.items ?? data.jobs ?? [],
  };
}

export async function simulateJob(payload: {
  rawText?: string;
  imageBase64?: string;
  imageMimeType?: string;
}): Promise<{ job?: Job; status?: string; id?: number | null }> {
  const res = await fetch(`${API_URL}/api/jobs/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `Simulation failed: ${res.status}`);
  }
  return data as { job?: Job; status?: string; id?: number | null };
}

export async function fetchJobs(status: JobStatusFilter = "ALL"): Promise<Job[]> {
  const qs = status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
  const res = await fetch(`${API_URL}/api/jobs${qs}`);
  if (!res.ok) throw new Error(`Failed to fetch jobs: ${res.status}`);
  const data = (await res.json()) as { items?: Job[]; jobs?: Job[] };
  return data.items ?? data.jobs ?? [];
}

/** There is no single-job backend endpoint; reuse the list endpoint and pick the id. */
export async function getJob(id: number): Promise<Job> {
  const jobs = await fetchJobs();
  const job = jobs.find((item) => item.id === id);
  if (!job) throw new Error(`Job ${id} not found`);
  return job;
}

export async function fetchApplications(): Promise<Application[]> {
  const res = await fetch(`${API_URL}/api/applications`);
  if (!res.ok) throw new Error(`Failed to fetch applications: ${res.status}`);
  const data = (await res.json()) as { applications: Application[] };
  return data.applications;
}

export async function sendApplication(jobId: number, subject: string, body: string) {
  const res = await fetch(`${API_URL}/api/applications/${jobId}/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subject, body }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Send failed: ${res.status}`);
  return data;
}

export async function fetchWhatsappStatus(): Promise<WhatsAppStatus> {
  const res = await fetch(`${WORKER_URL}/status`);
  if (!res.ok) throw new Error("Worker offline");
  return (await res.json()) as WhatsAppStatus;
}

export async function refreshWhatsappChannels() {
  const res = await fetch(`${WORKER_URL}/refresh`, {
    method: "POST",
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error("Failed to refresh");
  return res.json();
}

export async function addWhatsappChannelByLink(input: string) {
  const res = await fetch(`${WORKER_URL}/channels/add-by-link`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });
  if (!res.ok) throw new Error("Failed to add channel");
  return res.json();
}

export async function saveWhatsappChannels(jids: string[]) {
  const res = await fetch(`${WORKER_URL}/channels`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jids }),
  });
  if (!res.ok) throw new Error("Failed to save channels");
  return res.json();
}

export async function logoutWhatsapp() {
  const res = await fetch(`${WORKER_URL}/logout`, { method: "POST" });
  if (!res.ok) throw new Error("Logout failed");
  return res.json();
}

export async function fetchResumes(): Promise<ResumeMeta[]> {
  const res = await fetch(`${API_URL}/api/resume`);
  if (!res.ok) throw new Error("Failed to load resumes");
  const json = (await res.json()) as { resumes: ResumeMeta[] };
  return json.resumes;
}

export async function uploadResume(filename: string, contentBase64: string) {
  const res = await fetch(`${API_URL}/api/resume`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, contentBase64 }),
  });
  if (!res.ok) throw new Error("Upload failed");
  return res.json();
}

export async function activateResume(id: string) {
  const res = await fetch(`${API_URL}/api/resume/${id}/active`, { method: "PATCH" });
  if (!res.ok) throw new Error("Failed to set active");
  return res.json();
}

export async function updateResumeSkills(
  id: string,
  skills: string[],
): Promise<ResumeSkillsResponse> {
  const res = await fetch(`${API_URL}/api/resume/${id}/skills`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skills }),
  });
  const data = (await res.json().catch(() => null)) as
    | (ResumeSkillsResponse & { error?: string })
    | null;
  if (!res.ok) {
    throw new Error(data?.error ?? `Failed to save skills: ${res.status}`);
  }
  if (!data) throw new Error("Failed to save skills: empty response");
  return data;
}

export async function deleteResume(id: string) {
  const res = await fetch(`${API_URL}/api/resume/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete resume");
  return res.json();
}

export async function fetchResumeStatus(id: string): Promise<ResumeStatusResponse> {
  const res = await fetch(`${API_URL}/api/resume/${id}/status`);
  if (!res.ok) throw new Error("Failed to fetch resume extraction status");
  return (await res.json()) as ResumeStatusResponse;
}

export async function updateResumeProfile(
  id: string,
  profile: Partial<Pick<ResumeMeta, "introSummary" | "primaryRole" | "yearsOfExperience" | "experiences" | "projects" | "certificates" | "skills">>,
): Promise<ResumeSkillsResponse> {
  const res = await fetch(`${API_URL}/api/resume/${id}/profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error((json as { error?: string }).error ?? "Failed to update resume profile");
  }
  return json as ResumeSkillsResponse;
}

export async function reanalyzeResume(id: string): Promise<{ status?: string; resume?: ResumeMeta }> {
  const res = await fetch(`${API_URL}/api/resume/${id}/reanalyze`, {
    method: "POST",
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error((json as { error?: string }).error ?? "Failed to re-analyze resume");
  }
  return json as { status?: string; resume?: ResumeMeta };
}

export async function uploadIntroVideo(
  resumeId: string,
  file: File,
): Promise<{ introVideoUrl?: string | null; resume?: ResumeMeta }> {
  const form = new FormData();
  form.append("video", file);
  const res = await fetch(`${API_URL}/api/resume/${resumeId}/intro-video`, {
    method: "POST",
    body: form,
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error((json as { error?: string }).error ?? "Failed to upload intro video");
  }
  return json as { introVideoUrl?: string | null; resume?: ResumeMeta };
}

export async function deleteIntroVideo(resumeId: string): Promise<{ resume?: ResumeMeta }> {
  const res = await fetch(`${API_URL}/api/resume/${resumeId}/intro-video`, {
    method: "DELETE",
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error((json as { error?: string }).error ?? "Failed to delete intro video");
  }
  return json as { resume?: ResumeMeta };
}

export function resumeFileUrl(id: string): string {
  return `${API_URL}/api/resume/${id}/file`;
}

export async function fetchProfilePreferences(): Promise<ProfilePreferences> {
  const res = await fetch(`${API_URL}/api/profile/preferences`);
  if (!res.ok) throw new Error(`Failed to fetch profile preferences: ${res.status}`);
  return (await res.json()) as ProfilePreferences;
}

export async function updateProfilePreferences(
  input: UpdateProfilePreferencesInput,
): Promise<ProfilePreferences> {
  const res = await fetch(`${API_URL}/api/profile/preferences`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `Failed to update preferences: ${res.status}`);
  }
  return data as ProfilePreferences;
}
