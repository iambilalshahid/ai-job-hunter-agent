import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";

const scoredJobSchema = z.object({
  title: z.string().nullable(),
  companyName: z.string().nullable(),
  location: z.string().nullable(),
  experienceMin: z.number().int().nullable(),
  experienceMax: z.number().int().nullable(),
  skills: z.array(z.string()),
  applyEmail: z.string().email().nullable(),
  matchScore: z.number().int().min(0).max(100),
  matchReason: z.string(),
});

const SYSTEM_PROMPT = `You extract structured job data and score how well it matches a Full-Stack TypeScript/React/Node/Bun developer.
Return ONLY valid JSON with these exact keys:
{
  "title": string | null,
  "companyName": string | null,
  "location": string | null,
  "experienceMin": number | null,
  "experienceMax": number | null,
  "skills": string[],
  "applyEmail": string | null,
  "matchScore": number (0-100),
  "matchReason": string (1 short sentence)
}`;

export async function scoreJob(jobId: number, rawText: string) {
  if (!env.GROQ_API_KEY) return null;

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: rawText },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Groq API error: ${res.status}`);
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty Groq response");

  const parsed = scoredJobSchema.parse(JSON.parse(content));
  const status = !parsed.applyEmail || parsed.matchScore < 60 ? "SKIPPED" : "PENDING";

  return prisma.job.update({
    where: { id: jobId },
    data: {
      title: parsed.title,
      companyName: parsed.companyName,
      location: parsed.location,
      experienceMin: parsed.experienceMin,
      experienceMax: parsed.experienceMax,
      skills: JSON.stringify(parsed.skills),
      applyEmail: parsed.applyEmail,
      matchScore: parsed.matchScore,
      matchReason: parsed.matchReason,
      status,
    },
  });
}
