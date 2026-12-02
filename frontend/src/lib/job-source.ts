import type { Job } from "@/types";

export function formatJobSource(job: Job): string {
  const platform = (job.sourcePlatform ?? job.source ?? "").toUpperCase();
  const subType = (job.sourceSubType ?? "").toUpperCase();
  const name = job.sourceName?.trim();

  if (platform === "SIMULATE") {
    return job.sourceType === "IMAGE_FLYER" || job.rawImageUrl
      ? "Simulator · Flyer VLM"
      : "Simulator · Text";
  }

  if (platform === "WHATSAPP") {
    if (subType === "CHANNEL" && name) return `WhatsApp · Channel: ${name}`;
    if (subType === "GROUP" && name) return `WhatsApp · Group: ${name}`;
    if (subType === "COMMUNITY" && name) return `WhatsApp · Community: ${name}`;
    if (name) return `WhatsApp · ${name}`;
    return "WhatsApp";
  }

  if (platform === "CAREER_PAGE") {
    return name ? `Career Page · ${name}` : "Career Page";
  }

  if (platform === "EMAIL_ALERT") {
    return name ? `Email Alert · ${name}` : "Email Alert";
  }

  return "WhatsApp";
}
