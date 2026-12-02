import type { Application } from "../../generated/prisma/client";

export { ApplicationStatus } from "../../generated/prisma/client";

/** Prisma row as returned by queries. */
export type ApplicationRecord = Application;

/** Wire shape of an application: res.json() serializes Prisma Date fields to ISO strings. */
export type ApplicationDTO = Omit<ApplicationRecord, "sentAt" | "createdAt"> & {
  sentAt: string | null;
  createdAt: string;
};

/** Validated body of POST /api/applications/:jobId/send. */
export type SendApplicationInput = { subject: string; body: string };

export type SendApplicationResponse = { application: ApplicationDTO };
export type ApplicationListResponse = { applications: ApplicationDTO[] };
