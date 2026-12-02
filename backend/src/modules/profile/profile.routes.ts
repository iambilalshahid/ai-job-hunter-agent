import { Router } from "express";
import {
  getProfilePreferences,
  updatePreferencesSchema,
  updateProfilePreferences,
} from "../../services/profile.service";
import { parseOrThrow } from "../../validation";

export const profileRouter = Router();

profileRouter.get("/preferences", async (_req, res, next) => {
  try {
    res.json(await getProfilePreferences());
  } catch (err) {
    next(err);
  }
});

profileRouter.put("/preferences", async (req, res, next) => {
  try {
    const input = parseOrThrow(updatePreferencesSchema, req.body, "Invalid preferences payload");
    res.json(await updateProfilePreferences(input));
  } catch (err) {
    next(err);
  }
});
