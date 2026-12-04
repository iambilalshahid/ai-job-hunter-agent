import { Router } from "express";
import { resolveIngestKey } from "../../services/ingest-key.service";
import { getJobById, ingestJob, listJobs, simulateJob } from "../../services/jobs.service";
import { idParamSchema, ingestSchema, listJobsQuerySchema, parseOrThrow, simulateJobSchema } from "../../validation";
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
    const body = parseOrThrow(simulateJobSchema, req.body ?? {}, "Invalid simulate payload");
    const job = await simulateJob(authUser(req).id, body);
    res.status(201).json(job);
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/", async (req, res, next) => {
  try {
    const query = parseOrThrow(listJobsQuerySchema, req.query, "Invalid jobs query");
    res.json(await listJobs(authUser(req).id, query));
  } catch (err) {
    next(err);
  }
});

jobsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = parseOrThrow(idParamSchema, req.params.id, "Invalid job id");
    res.json(await getJobById(authUser(req).id, id));
  } catch (err) {
    next(err);
  }
});
