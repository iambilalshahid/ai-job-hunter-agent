import { INGEST_API_KEY, INGEST_URL } from "../config/env";
import { buildMessageKey, getMessageId, isForwardSuppressed, recordForwardOutcome } from "./forward-dedupe";
import { getTargetJids, isWorkerConnected } from "./state";

export interface ForwardJobMeta {
  imageBase64?: string;
  imageMimeType?: string;
  sourceSubType?: "CHANNEL" | "COMMUNITY" | "GROUP" | "DIRECT";
  sourceName?: string;
  messageId?: string;
}

/**
 * Terminal responses: the post was stored, deduped, or intentionally skipped.
 * 429 and 5xx stay retryable; other 4xx are permanent payload/auth problems.
 */
function isTerminalStatus(status: number): boolean {
  if (status >= 200 && status < 300) return true;
  return status >= 400 && status < 500 && status !== 429;
}

export async function forwardJob(
  sourceRef: string,
  rawText: string,
  metaOrImageBase64?: string | ForwardJobMeta,
  legacyImageMimeType?: string,
) {
  const meta: ForwardJobMeta =
    typeof metaOrImageBase64 === "string"
      ? { imageBase64: metaOrImageBase64, imageMimeType: legacyImageMimeType }
      : (metaOrImageBase64 ?? {});

  const trimmed = rawText.trim();
  if (!trimmed && !meta.imageBase64) return;

  const messageKey = buildMessageKey(sourceRef, meta.messageId);
  if (messageKey && isForwardSuppressed(messageKey)) {
    return;
  }

  try {
    const res = await fetch(INGEST_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(INGEST_API_KEY ? { "x-api-key": INGEST_API_KEY } : {}),
      },
      body: JSON.stringify({
        source: "WHATSAPP",
        sourceRef,
        sourcePlatform: "WHATSAPP",
        ...(meta.sourceSubType ? { sourceSubType: meta.sourceSubType } : {}),
        ...(meta.sourceName ? { sourceName: meta.sourceName } : {}),
        rawText: trimmed || "[Job Poster Image]",
        ...(meta.imageBase64 && meta.imageMimeType
          ? { imageBase64: meta.imageBase64, imageMimeType: meta.imageMimeType }
          : {}),
      }),
    });

    const responseText = await res.text();
    if (messageKey) {
      recordForwardOutcome(messageKey, isTerminalStatus(res.status) ? "done" : "retry");
    }

    // The status alone cannot tell `created` from `duplicate`/`skipped_*`; log the body.
    const bodyPreview = responseText.length > 300 ? `${responseText.slice(0, 300)}...` : responseText;
    if (res.ok) {
      console.log(`Forwarded from ${sourceRef} -> ${res.status} ${bodyPreview}`);
    } else {
      console.error(`Ingest rejected from ${sourceRef} -> ${res.status} ${bodyPreview}`);
    }
  } catch (err) {
    if (messageKey) recordForwardOutcome(messageKey, "retry");
    console.error("Ingest failed:", err);
  }
}

export async function pollTargetChannels(client: any) {
  if (!isWorkerConnected() || getTargetJids().size === 0) return;
  for (const jid of getTargetJids()) {
    try {
      const chat = await client.getChatById(jid);
      if (chat && typeof (chat as any).fetchMessages === "function") {
        const msgs = await (chat as any).fetchMessages({ limit: 5 });
        for (const m of msgs) {
          if (m.body) await forwardJob(jid, m.body, { messageId: getMessageId(m) });
        }
      }
    } catch {
      // ignore
    }
  }
}

// Poll selected channels every 60 seconds so no posts are missed.
export function startPolling(client: any): void {
  setInterval(() => {
    void pollTargetChannels(client);
  }, 60000);
}
