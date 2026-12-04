import { env } from "../config/env";
import { createLogger } from "../lib/logger";
import { prisma } from "../lib/prisma";
import { HttpError } from "../middlewares/error-handler";
import type {
  ApplicationDTO,
  ApplicationListResponse,
  ApplicationRecord,
  ResumeAttachment,
  SendApplicationInput,
  SendApplicationResponse,
} from "../types";
import { getActiveResumeAttachment } from "./resume.service";

const log = createLogger("applications");

const SEND_TIMEOUT_MS = 30_000;
const EMAIL_NOT_CONFIGURED = "Email sending is not configured on the server";

/**
 * QA-049: guard + send + record must not interleave, or two parallel requests both pass
 * the 30-day and daily-cap checks. Sends are serialized per user with an in-process
 * promise chain, and a second request for a job that is already queued/in flight is
 * refused with 409. ASSUMPTION: the API runs as ONE process (bun server.ts); with several
 * instances this lock must move to the database (e.g. a unique pending-send row).
 */
const userSendChains = new Map<number, Promise<void>>();
const jobsInFlight = new Set<string>();

async function withUserSendLock<T>(userId: number, fn: () => Promise<T>): Promise<T> {
  const previous = userSendChains.get(userId) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => current);
  userSendChains.set(userId, tail);
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (userSendChains.get(userId) === tail) userSendChains.delete(userId);
  }
}

/**
 * QA-057: provider failure with a short client message; the full provider detail is only
 * stored in Application.error and logged.
 */
class EmailProviderError extends Error {
  constructor(
    readonly clientMessage: string,
    detail: string,
  ) {
    super(detail);
  }
}

async function sendViaResend(to: string, subject: string, text: string, attachment: ResumeAttachment) {
  // Checked earlier too (sendApplicationLocked); kept so this helper is never called unconfigured.
  if (!env.RESEND_API_KEY) throw new HttpError(503, EMAIL_NOT_CONFIGURED);

  let res: Response;
  try {
    res = await fetch(env.RESEND_API_URL, {
      method: "POST",
      // A hung provider must not hold the per-user send lock forever.
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: env.RESEND_FROM,
        to: [to],
        subject,
        text,
        attachments: [{ filename: attachment.filename, content: attachment.contentBase64 }],
      }),
    });
  } catch (err) {
    const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    throw new EmailProviderError("Email provider could not be reached", `Resend request failed: ${detail}`);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new EmailProviderError(
      `Email provider rejected the message (HTTP ${res.status})`,
      `Resend error ${res.status}: ${errText.slice(0, 2000)}`,
    );
  }
}

/** Only PENDING jobs (or FAILED ones, as a retry) may be emailed. */
const SENDABLE_STATUSES: ReadonlySet<string> = new Set(["PENDING", "FAILED"]);

/**
 * QA-048: the scam / SKIPPED lock must hold on the server, not only in the UI.
 * Checked before the CV is resolved, so a refused job never creates an Application row.
 */
function assertJobSendable(job: { status: string; isSuspectedScam: boolean; isJobPosting: boolean }): void {
  if (job.isSuspectedScam) {
    throw new HttpError(409, "Job is flagged as a suspected scam and cannot be sent");
  }
  if (!job.isJobPosting) {
    throw new HttpError(409, "This post is not a job posting and cannot be sent");
  }
  if (!SENDABLE_STATUSES.has(job.status)) {
    throw new HttpError(409, `Job is ${job.status} and cannot be sent (only PENDING or FAILED jobs can be sent)`);
  }
}

export async function listApplications(userId: number): Promise<ApplicationListResponse> {
  const applications = await prisma.application.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return { applications: applications.map(toApplicationDTO) };
}

export async function sendApplication(
  userId: number,
  jobId: number,
  input: SendApplicationInput,
): Promise<SendApplicationResponse> {
  const jobKey = `${userId}:${jobId}`;
  if (jobsInFlight.has(jobKey)) {
    throw new HttpError(409, "This application is already being sent");
  }
  jobsInFlight.add(jobKey);
  try {
    return await withUserSendLock(userId, () => sendApplicationLocked(userId, jobId, input));
  } finally {
    jobsInFlight.delete(jobKey);
  }
}

async function sendApplicationLocked(
  userId: number,
  jobId: number,
  input: SendApplicationInput,
): Promise<SendApplicationResponse> {
  // Scoped lookup: another user's job id is simply "not found", never sendable.
  const job = await prisma.job.findFirst({ where: { id: jobId, userId } });
  if (!job) throw new HttpError(404, "Job not found");
  if (!job.applyEmail) throw new HttpError(400, "Job has no applyEmail");
  assertJobSendable(job);

  // QA-057: a missing mail config is a server problem, not a failed attempt. Refuse before the
  // CV, the send guards or any record, so no FAILED row is stored and the job stays PENDING.
  if (!env.RESEND_API_KEY) throw new HttpError(503, EMAIL_NOT_CONFIGURED);

  // Resolve the CV before any guard or send: a missing/corrupt file must not create an attempt.
  const attachment = await getActiveResumeAttachment(userId);

  // 30-day no-reapply check
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentSameEmail = await prisma.application.findFirst({
    where: { userId, toEmail: job.applyEmail, status: "SENT", sentAt: { gte: thirtyDaysAgo } },
    select: { id: true },
  });
  if (recentSameEmail) throw new HttpError(409, "Already applied to this email within 30 days");

  // Daily cap of 15 per account
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const sentToday = await prisma.application.count({
    where: { userId, status: "SENT", sentAt: { gte: startOfDay } },
  });
  if (sentToday >= 15) throw new HttpError(429, "Daily application cap (15) reached");

  try {
    await sendViaResend(job.applyEmail, input.subject, input.body, attachment);

    const application = await prisma.application.create({
      data: {
        userId,
        jobId: job.id,
        toEmail: job.applyEmail,
        subject: input.subject,
        body: input.body,
        status: "SENT",
        sentAt: new Date(),
      },
    });
    await prisma.job.update({ where: { id: job.id }, data: { status: "APPLIED" } });

    return { application: toApplicationDTO(application) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email send failed";
    log.error({ err, jobId: job.id }, "application send failed");
    await prisma.application.create({
      data: {
        userId,
        jobId: job.id,
        toEmail: job.applyEmail,
        subject: input.subject,
        body: input.body,
        status: "FAILED",
        error: message,
      },
    });
    await prisma.job.update({ where: { id: job.id }, data: { status: "FAILED" } });
    // Full provider text stays in Application.error + the log; the client gets a short reason.
    throw new HttpError(502, err instanceof EmailProviderError ? err.clientMessage : "Email send failed");
  }
}

/** Prisma Date -> ISO string, matching what res.json() produced before the split. */
function toApplicationDTO(application: ApplicationRecord): ApplicationDTO {
  return {
    ...application,
    sentAt: application.sentAt ? application.sentAt.toISOString() : null,
    createdAt: application.createdAt.toISOString(),
  };
}
