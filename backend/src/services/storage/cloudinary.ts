import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { env } from "../../config/env";
import { createLogger } from "../../lib/logger";

const log = createLogger("cloudinary");

let configured = false;

export function isCloudinaryConfigured(): boolean {
  if (configured) return true;
  if (env.CLOUDINARY_URL) {
    cloudinary.config({ cloudinary_url: env.CLOUDINARY_URL, secure: true });
    configured = true;
    return true;
  }
  if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
    return true;
  }
  return false;
}

function uploadBuffer(
  buffer: Buffer,
  options: Record<string, unknown>,
): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err || !result) {
        reject(err ?? new Error("Cloudinary upload failed"));
        return;
      }
      resolve(result);
    });
    stream.end(buffer);
  });
}

export async function uploadResumePdf(
  buffer: Buffer,
  filename: string,
): Promise<{ url: string; publicId: string } | null> {
  if (!isCloudinaryConfigured()) return null;
  const safeBase = filename.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]/g, "_");
  const result = await uploadBuffer(buffer, {
    folder: "ai-job-agent/resumes",
    public_id: `${Date.now()}-${safeBase}`,
    resource_type: "auto",
    type: "upload",
  });
  return { url: result.secure_url, publicId: result.public_id };
}

export async function uploadIntroVideo(
  buffer: Buffer,
  filename: string,
): Promise<{ url: string; publicId: string; thumbnailUrl: string } | null> {
  if (!isCloudinaryConfigured()) return null;
  if (buffer.length > 50 * 1024 * 1024) {
    throw new Error("Intro video exceeds 50MB limit");
  }
  const safeBase = filename.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]/g, "_");
  const result = await uploadBuffer(buffer, {
    folder: "ai-job-agent/intro-videos",
    public_id: `${Date.now()}-${safeBase}`,
    resource_type: "video",
    type: "upload",
  });
  const thumbnailUrl = cloudinary.url(result.public_id, {
    resource_type: "video",
    format: "jpg",
    secure: true,
  });
  return { url: result.secure_url, publicId: result.public_id, thumbnailUrl };
}

export async function uploadJobFlyer(
  base64: string,
  mimeType: string,
): Promise<{ url: string; publicId: string } | null> {
  if (!isCloudinaryConfigured()) return null;
  const dataUri = `data:${mimeType};base64,${base64}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    folder: "ai-job-agent/flyers",
    resource_type: "image",
    type: "upload",
  });
  return { url: result.secure_url, publicId: result.public_id };
}

export async function deleteAsset(
  publicId: string,
  resourceType: "image" | "video" | "raw" = "image",
): Promise<void> {
  if (!isCloudinaryConfigured() || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (err) {
    log.warn({ err, publicId, resourceType }, "Cloudinary asset delete failed");
  }
}
