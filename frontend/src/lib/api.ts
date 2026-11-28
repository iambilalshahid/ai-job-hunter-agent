const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export type Job = {
  id: number;
  source: "WHATSAPP" | "CAREER_PAGE" | "EMAIL_ALERT";
  sourceRef: string | null;
  rawText: string;
  title: string | null;
  companyName: string | null;
  location: string | null;
  applyEmail: string | null;
  matchScore: number | null;
  matchReason: string | null;
  status: "NEW" | "SKIPPED" | "PENDING" | "APPLIED" | "FAILED";
  createdAt: string;
};

export type Application = {
  id: number;
  jobId: number;
  toEmail: string;
  subject: string;
  body: string;
  status: "DRAFT" | "SENT" | "FAILED" | "REJECTED";
  error: string | null;
  sentAt: string | null;
  createdAt: string;
};

export async function fetchJobs(status?: string): Promise<Job[]> {
  const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
  const res = await fetch(`${API_URL}/api/jobs${qs}`);
  if (!res.ok) throw new Error(`Failed to fetch jobs: ${res.status}`);
  const data = (await res.json()) as { jobs: Job[] };
  return data.jobs;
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
