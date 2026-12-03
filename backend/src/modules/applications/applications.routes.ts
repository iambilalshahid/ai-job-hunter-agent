import { Router } from "express";
import { listApplications, sendApplication } from "../../services/applications.service";
import { authUser } from "../../middlewares/require-auth";
import { parseOrThrow, sendApplicationSchema, sendJobIdSchema } from "../../validation";

export const applicationsRouter = Router();

applicationsRouter.get("/", async (req, res, next) => {
  try {
    res.json(await listApplications(authUser(req).id));
  } catch (err) {
    next(err);
  }
});

applicationsRouter.post("/:jobId/send", async (req, res, next) => {
  try {
    const jobId = parseOrThrow(sendJobIdSchema, req.params.jobId, "Invalid jobId");
    const input = parseOrThrow(sendApplicationSchema, req.body, "subject and body are required");

    res.status(201).json(await sendApplication(authUser(req).id, jobId, input));
  } catch (err) {
    next(err);
  }
});
