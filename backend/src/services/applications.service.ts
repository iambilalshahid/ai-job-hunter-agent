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

async function sendViaResend(to: string, subject: string, text: string, attachment: ResumeAttachment) {
  if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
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

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend error ${res.status}: ${errText}`);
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
  // Scoped lookup: another user's job id is simply "not found", never sendable.
  const job = await prisma.job.findFirst({ where: { id: jobId, userId } });
  if (!job) throw new HttpError(404, "Job not found");
  if (!job.applyEmail) throw new HttpError(400, "Job has no applyEmail");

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
    throw new HttpError(502, message);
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
