import type { Job } from "../../generated/prisma/client";

// Re-export the Prisma enums so application code imports domain concepts from one place.
// JobStatus is also a runtime value (used to validate the status query filter).
export { JobSource, JobStatus } from "../../generated/prisma/client";

/** Prisma row as returned by queries. */
export type JobRecord = Job;

/** Wire shape of a job: res.json() serializes Prisma Date fields to ISO strings. */
export type JobDTO = Omit<JobRecord, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

/** Validated result of the Groq scoring call, before it is persisted. */
export type ScoredJobResult = {
  title: string | null;
  companyName: string | null;
  location: string | null;
  experienceMin: number | null;
  experienceMax: number | null;
  skills: string[];
  applyEmail: string | null;
  matchScore: number;
  matchReason: string;
};

/** POST /api/jobs/ingest response. `skipped_no_email` never creates a row. */
export type IngestResponse = {
  status: "duplicate" | "created" | "skipped_no_email" | "skipped_noise";
  id: number | null;
};

/** GET /api/jobs response. */
export type JobListResponse = { jobs: JobDTO[] };
