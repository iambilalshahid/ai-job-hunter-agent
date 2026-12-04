import { Router } from "express";
import {
  activateResume,
  deleteResume,
  deleteResumeIntroVideo,
  getResumeFile,
  getResumeStatus,
  listResumes,
  reanalyzeResume,
  updateResumeProfile,
  updateResumeSkills,
  uploadResume,
  uploadResumeIntroVideo,
} from "../../services/resume.service";
import { authUser } from "../../middlewares/require-auth";
import { parseOrThrow, resumeUploadSchema, updateResumeSkillsSchema } from "../../validation";

export const resumeRouter = Router();

resumeRouter.get("/", async (req, res, next) => {
  try {
    res.json(await listResumes(authUser(req).id));
  } catch (err) {
    next(err);
  }
});

async function handleResumeUpload(req: Parameters<Parameters<typeof resumeRouter.post>[1]>[0], res: Parameters<Parameters<typeof resumeRouter.post>[1]>[1], next: Parameters<Parameters<typeof resumeRouter.post>[1]>[2]) {
  try {
    const input = parseOrThrow(resumeUploadSchema, req.body, "filename and contentBase64 are required");
    res.status(201).json(await uploadResume(authUser(req).id, input.filename, input.contentBase64));
  } catch (err) {
    next(err);
  }
}

resumeRouter.post("/", handleResumeUpload);
resumeRouter.put("/", handleResumeUpload);

resumeRouter.get("/:id/file", async (req, res, next) => {
  try {
    const { filename, content } = await getResumeFile(authUser(req).id, req.params.id);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(filename)}"`);
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(content);
  } catch (err) {
    next(err);
  }
});

resumeRouter.post("/:id/reanalyze", async (req, res, next) => {
  try {
    res.json(await reanalyzeResume(authUser(req).id, req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.get("/:id/status", async (req, res, next) => {
  try {
    res.json(await getResumeStatus(authUser(req).id, req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch("/:id/profile", async (req, res, next) => {
  try {
    res.json(await updateResumeProfile(authUser(req).id, req.params.id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch("/:id/skills", async (req, res, next) => {
  try {
    const input = parseOrThrow(updateResumeSkillsSchema, req.body, "skills array is required");
    res.json(await updateResumeSkills(authUser(req).id, req.params.id, input.skills));
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch("/:id/active", (req, res, next) => {
  try {
    res.json(activateResume(authUser(req).id, req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.delete("/:id", async (req, res, next) => {
  try {
    res.json(await deleteResume(authUser(req).id, req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.post("/:id/intro-video", async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as { filename?: string; contentBase64?: string };
    if (!body.contentBase64) {
      res.status(400).json({ error: "contentBase64 is required" });
      return;
    }
    const buffer = Buffer.from(body.contentBase64, "base64");
    res.status(201).json(await uploadResumeIntroVideo(authUser(req).id, req.params.id, body.filename ?? "intro.mp4", buffer));
  } catch (err) {
    next(err);
  }
});

resumeRouter.delete("/:id/intro-video", async (req, res, next) => {
  try {
    res.json(await deleteResumeIntroVideo(authUser(req).id, req.params.id));
  } catch (err) {
    next(err);
  }
});
