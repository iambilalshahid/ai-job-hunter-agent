import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../middlewares/error-handler";

export const applicationsRouter = Router();

const sendSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});

async function sendViaResend(to: string, subject: string, text: string) {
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
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend error ${res.status}: ${errText}`);
  }
}

applicationsRouter.get("/", async (_req, res, next) => {
  try {
    const applications = await prisma.application.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    res.json({ applications });
  } catch (err) {
    next(err);
  }
});

applicationsRouter.post("/:jobId/send", async (req, res, next) => {
  try {
    const jobId = Number(req.params.jobId);
    if (!Number.isInteger(jobId) || jobId <= 0) throw new HttpError(400, "Invalid jobId");

    const parsed = sendSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "subject and body are required");

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new HttpError(404, "Job not found");
    if (!job.applyEmail) throw new HttpError(400, "Job has no applyEmail");

    // 30-day no-reapply check
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentSameEmail = await prisma.application.findFirst({
      where: { toEmail: job.applyEmail, status: "SENT", sentAt: { gte: thirtyDaysAgo } },
      select: { id: true },
    });
    if (recentSameEmail) throw new HttpError(409, "Already applied to this email within 30 days");

    // Daily cap of 15
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const sentToday = await prisma.application.count({
      where: { status: "SENT", sentAt: { gte: startOfDay } },
    });
    if (sentToday >= 15) throw new HttpError(429, "Daily application cap (15) reached");

    try {
      await sendViaResend(job.applyEmail, parsed.data.subject, parsed.data.body);

      const application = await prisma.application.create({
        data: {
          jobId: job.id,
          toEmail: job.applyEmail,
          subject: parsed.data.subject,
          body: parsed.data.body,
          status: "SENT",
          sentAt: new Date(),
        },
      });
      await prisma.job.update({ where: { id: job.id }, data: { status: "APPLIED" } });

      res.status(201).json({ application });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Email send failed";
      await prisma.application.create({
        data: {
          jobId: job.id,
          toEmail: job.applyEmail,
          subject: parsed.data.subject,
          body: parsed.data.body,
          status: "FAILED",
          error: message,
        },
      });
      await prisma.job.update({ where: { id: job.id }, data: { status: "FAILED" } });
      throw new HttpError(502, message);
    }
  } catch (err) {
    next(err);
  }
});
