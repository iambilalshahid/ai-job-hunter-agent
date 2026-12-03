import { Router } from "express";
import { resolveIngestKey } from "../../services/ingest-key.service";
import { getJobById, ingestJob, listJobs, simulateJob } from "../../services/jobs.service";
import { JobStatus } from "../../types";
import { ingestSchema, parseOrThrow } from "../../validation";
import { authUser, requireAuth } from "../../middlewares/require-auth";

export const jobsRouter = Router();

// Public on purpose: the WhatsApp worker posts here with a personal ingest key (x-api-key),
// and the job is stored in, and scored for, that key's account.
jobsRouter.post("/ingest", async (req, res, next) => {
  try {
    const userId = await resolveIngestKey(req.header("x-api-key"));
    const input = parseOrThrow(ingestSchema, req.body, "Invalid job payload");

    const result = await ingestJob(userId, input);
    // 200 = request handled and nothing new stored; 201 = a job row was created.
    if (
      result.status === "duplicate" ||
      result.status === "skipped_no_email" ||
      result.status === "skipped_noise"
    ) {
      res.status(200).json(result);
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// Everything below is the dashboard API and needs a session.
jobsRouter.use(requireAuth);

jobsRouter.post("/simulate", async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as { rawText?: string; imageBase64?: string; imageMimeType?: string };
    const job = await simulateJob(authUser(req).id, body);
    res.status(201).json(job);
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/", async (req, res, next) => {
  try {
    const statusParam = typeof req.query.status === "string" ? req.query.status : undefined;
    const status = statusParam && statusParam !== "ALL" && statusParam in JobStatus ? (statusParam as JobStatus) : undefined;
    const page = typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
    const limit = typeof req.query.limit === "string" ? Number.parseInt(req.query.limit, 10) : 12;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const hideNoise = req.query.hideNoise !== "false";

    res.json(await listJobs(authUser(req).id, { page, limit, status, search, hideNoise }));
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: "Invalid job id" });
      return;
    }
    res.json(await getJobById(authUser(req).id, id));
  } catch (err) {
    next(err);
  }
});
