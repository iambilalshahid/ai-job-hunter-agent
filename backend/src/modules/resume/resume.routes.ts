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
import {
  introVideoUploadSchema,
  parseOrThrow,
  resumeUploadSchema,
  updateResumeProfileSchema,
  updateResumeSkillsSchema,
} from "../../validation";

export const resumeRouter = Router();

/**
 * QA-062: `filename="My CV.pdf"` (ASCII fallback: non-ASCII, quotes, backslashes → "_") plus
 * RFC 5987 `filename*=UTF-8''My%20CV.pdf` for the exact name. Was encodeURIComponent in the
 * plain parameter, which browsers showed as "My%20CV.pdf".
 */
function contentDisposition(filename: string): string {
  const fallback = filename.replace(/[^\x20-\x7e]|["\\]/g, "_") || "resume.pdf";
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `inline; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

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
    res.setHeader("Content-Disposition", contentDisposition(filename));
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
    const input = parseOrThrow(updateResumeProfileSchema, req.body ?? {}, "Invalid resume profile payload");
    res.json(await updateResumeProfile(authUser(req).id, req.params.id, input));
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

resumeRouter.patch("/:id/active", async (req, res, next) => {
  try {
    res.json(await activateResume(authUser(req).id, req.params.id));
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
    const body = parseOrThrow(introVideoUploadSchema, req.body ?? {}, "contentBase64 is required");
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
