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
import { parseOrThrow, resumeUploadSchema, updateResumeSkillsSchema } from "../../validation";

export const resumeRouter = Router();

resumeRouter.get("/", (_req, res) => {
  res.json(listResumes());
});

async function handleResumeUpload(req: Parameters<Parameters<typeof resumeRouter.post>[1]>[0], res: Parameters<Parameters<typeof resumeRouter.post>[1]>[1], next: Parameters<Parameters<typeof resumeRouter.post>[1]>[2]) {
  try {
    const input = parseOrThrow(resumeUploadSchema, req.body, "filename and contentBase64 are required");
    res.status(201).json(await uploadResume(input.filename, input.contentBase64));
  } catch (err) {
    next(err);
  }
}

resumeRouter.post("/", handleResumeUpload);
resumeRouter.put("/", handleResumeUpload);

resumeRouter.get("/:id/file", (req, res, next) => {
  try {
    const { filename, redirectUrl, absolutePath } = getResumeFile(req.params.id);
    if (redirectUrl) {
      res.redirect(302, redirectUrl);
      return;
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(filename)}"`);
    if (absolutePath) res.sendFile(absolutePath);
  } catch (err) {
    next(err);
  }
});

resumeRouter.post("/:id/reanalyze", async (req, res, next) => {
  try {
    res.json(await reanalyzeResume(req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.get("/:id/status", async (req, res, next) => {
  try {
    res.json(await getResumeStatus(req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch("/:id/profile", async (req, res, next) => {
  try {
    res.json(await updateResumeProfile(req.params.id, req.body ?? {}));
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch("/:id/skills", async (req, res, next) => {
  try {
    const input = parseOrThrow(updateResumeSkillsSchema, req.body, "skills array is required");
    res.json(await updateResumeSkills(req.params.id, input.skills));
  } catch (err) {
    next(err);
  }
});

resumeRouter.patch("/:id/active", (req, res, next) => {
  try {
    res.json(activateResume(req.params.id));
  } catch (err) {
    next(err);
  }
});

resumeRouter.delete("/:id", async (req, res, next) => {
  try {
    res.json(await deleteResume(req.params.id));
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
    res.status(201).json(await uploadResumeIntroVideo(req.params.id, body.filename ?? "intro.mp4", buffer));
  } catch (err) {
    next(err);
  }
});

resumeRouter.delete("/:id/intro-video", async (req, res, next) => {
  try {
    res.json(await deleteResumeIntroVideo(req.params.id));
  } catch (err) {
    next(err);
  }
});
