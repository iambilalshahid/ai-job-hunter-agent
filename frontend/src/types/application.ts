export type ApplicationStatus = "DRAFT" | "SENT" | "FAILED" | "REJECTED";

export interface Application {
  id: number;
  jobId: number;
  toEmail: string;
  subject: string;
  body: string;
  status: ApplicationStatus;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
}
