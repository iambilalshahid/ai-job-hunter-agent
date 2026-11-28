import { createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../middlewares/error-handler";
import { JobStatus } from "../../../generated/prisma/client";
import { scoreJob } from "./job-scorer";

export const jobsRouter = Router();

const ingestSchema = z.object({
  source: z.enum(["WHATSAPP", "CAREER_PAGE", "EMAIL_ALERT"]),
  sourceRef: z.string().optional(),
  rawText: z.string().min(1),
});

function hashJobText(text: string): string {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, " ");
  return createHash("sha256").update(normalized).digest("hex");
}

jobsRouter.post("/ingest", async (req, res, next) => {
  try {
    if (env.INGEST_API_KEY && req.header("x-api-key") !== env.INGEST_API_KEY) {
      throw new HttpError(401, "Invalid API key");
    }

    const parsed = ingestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Invalid job payload");
    }

    const { source, sourceRef, rawText } = parsed.data;
    const dedupeHash = hashJobText(rawText);

    const existing = await prisma.job.findUnique({ where: { dedupeHash }, select: { id: true } });
    if (existing) {
      res.status(200).json({ status: "duplicate", id: existing.id });
      return;
    }

    const job = await prisma.job.create({
      data: { source, sourceRef, dedupeHash, rawText, status: "NEW" },
      select: { id: true },
    });

    // Score asynchronously so WhatsApp ingest returns immediately.
    scoreJob(job.id, rawText).catch((err) => req.log.error({ err, jobId: job.id }, "job scoring failed"));

    res.status(201).json({ status: "created", id: job.id });
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/", async (req, res, next) => {
  try {
    const statusParam = typeof req.query.status === "string" ? req.query.status : undefined;
    const status = statusParam && statusParam in JobStatus ? (statusParam as JobStatus) : undefined;

    const jobs = await prisma.job.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});
