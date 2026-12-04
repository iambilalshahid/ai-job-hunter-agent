import { Router } from "express";
import {
  getProfilePreferences,
  updatePreferencesSchema,
  updateProfilePreferences,
} from "../../services/profile.service";
import { authUser } from "../../middlewares/require-auth";
import { getIngestKeyForUser } from "../../services/ingest-key.service";
import { parseOrThrow } from "../../validation";

export const profileRouter = Router();

profileRouter.get("/preferences", async (req, res, next) => {
  try {
    res.json(await getProfilePreferences(authUser(req).id));
  } catch (err) {
    next(err);
  }
});

profileRouter.put("/preferences", async (req, res, next) => {
  try {
    const input = parseOrThrow(updatePreferencesSchema, req.body, "Invalid preferences payload");
    res.json(await updateProfilePreferences(authUser(req).id, input));
  } catch (err) {
    next(err);
  }
});

// The signed-in user's personal key for the WhatsApp worker (`x-api-key` on POST /api/jobs/ingest).
profileRouter.get("/ingest-key", (req, res, next) => {
  try {
    res.json({ ingestKey: getIngestKeyForUser(authUser(req).id) });
  } catch (err) {
    next(err);
  }
});
