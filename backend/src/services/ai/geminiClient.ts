import { GoogleGenAI, type Part } from "@google/genai";
import type { z } from "zod";
import { env } from "../../config/env";
import { createLogger } from "../../lib/logger";

const log = createLogger("gemini");

let cachedClient: GoogleGenAI | null = null;

/** Returns a singleton GoogleGenAI client using AGENT_API_KEY, or null if unconfigured. */
export function getGeminiClient(): GoogleGenAI | null {
  if (!env.AGENT_API_KEY) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: env.AGENT_API_KEY });
  }
  return cachedClient;
}

export interface GenerateStructuredOptions<T> {
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T>;
  inlineData?: { data: string; mimeType: string };
  temperature?: number;
  /** Abort the call after this many ms (default 3 minutes). */
  timeoutMs?: number;
}

/**
 * Calls Gemini with structured JSON output and validates the response with Zod.
 * Returns null when AGENT_API_KEY is not configured.
 */
const GEMINI_TIMEOUT_MS = 180_000;

export async function generateStructuredJson<T>(
  options: GenerateStructuredOptions<T>,
): Promise<T | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const parts: Part[] = [{ text: options.prompt }];
  if (options.inlineData) {
    parts.push({
      inlineData: {
        data: options.inlineData.data,
        mimeType: options.inlineData.mimeType,
      },
    });
  }

  const response = await client.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: options.systemInstruction,
      temperature: options.temperature ?? 0.1,
      responseMimeType: "application/json",
      // Without a cap a dropped connection leaves the caller (and any PROCESSING row) waiting forever.
      abortSignal: AbortSignal.timeout(options.timeoutMs ?? GEMINI_TIMEOUT_MS),
    },
  });

  const text = response.text;
  if (!text) {
    log.error("Gemini returned empty response text");
    throw new Error("Empty Gemini response");
  }

  const parsedJson = JSON.parse(text) as unknown;
  return options.schema.parse(parsedJson);
}
