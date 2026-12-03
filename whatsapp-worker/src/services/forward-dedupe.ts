import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { FORWARD_STATE_FILE } from "../config/env";

type ForwardOutcome = "done" | "retry";

interface ForwardEntry {
  status: ForwardOutcome;
  attempts: number;
  lastAttemptAt: number;
}

type ForwardStore = Record<string, ForwardEntry>;

/** Keep the file small; oldest entries are pruned once this many are tracked. */
const MAX_ENTRIES = 2000;

/**
 * Retry ladder after a failed forward (quota exhausted, backend down, ...).
 * Minutes: 1m, 2m, 5m, 15m, 30m, 1h, then 6h. A failed post is never
 * re-scored on every 60s poll again, which used to burn the Gemini quota.
 */
const BACKOFF_MINUTES = [1, 2, 5, 15, 30, 60, 360];

let store: ForwardStore | null = null;

function load(): ForwardStore {
  if (store) return store;
  if (existsSync(FORWARD_STATE_FILE)) {
    try {
      const parsed = JSON.parse(readFileSync(FORWARD_STATE_FILE, "utf8")) as ForwardStore;
      store = parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      // corrupt file -> start clean, never crash the worker
      store = {};
    }
  } else {
    store = {};
  }
  return store;
}

function persist(entries: ForwardStore): void {
  try {
    const keys = Object.keys(entries);
    if (keys.length > MAX_ENTRIES) {
      keys
        .sort((a, b) => entries[a].lastAttemptAt - entries[b].lastAttemptAt)
        .slice(0, keys.length - MAX_ENTRIES)
        .forEach((key) => delete entries[key]);
    }
    const tmp = `${FORWARD_STATE_FILE}.tmp`;
    writeFileSync(tmp, JSON.stringify(entries));
    renameSync(tmp, FORWARD_STATE_FILE);
  } catch (err) {
    console.error("Failed to persist forward dedupe state:", err);
  }
}

/**
 * Stable key for one WhatsApp message. Returns null when the message has no id,
 * in which case the caller forwards without dedupe (same as before).
 */
export function buildMessageKey(sourceRef: string, messageId?: string): string | null {
  return messageId ? `${sourceRef}:${messageId}` : null;
}

/** Pull a stable id out of a whatsapp-web.js Message without importing its types here. */
export function getMessageId(message: any): string | undefined {
  const id = message?.id;
  if (typeof id === "string") return id;
  if (typeof id?._serialized === "string") return id._serialized;
  if (typeof id?.id === "string") return id.id;
  return undefined;
}

function backoffMs(attempts: number): number {
  const index = Math.min(Math.max(attempts, 1), BACKOFF_MINUTES.length) - 1;
  return BACKOFF_MINUTES[index] * 60_000;
}

/**
 * True when this message needs no more work: it was already handled, or its
 * last failure is still cooling down. A done message is never retried unless
 * the store file is deleted.
 */
export function isForwardSuppressed(key: string, now = Date.now()): boolean {
  const entry = load()[key];
  if (!entry) return false;
  if (entry.status === "done") return true;
  return now - entry.lastAttemptAt < backoffMs(entry.attempts);
}

/** Record the ingest result so polls do not re-score the same post every minute. */
export function recordForwardOutcome(key: string, outcome: ForwardOutcome, now = Date.now()): void {
  const entries = load();
  const previous = entries[key];
  entries[key] = {
    status: outcome,
    attempts: (previous?.attempts ?? 0) + 1,
    lastAttemptAt: now,
  };
  persist(entries);
}

/** Small read-only snapshot, useful while debugging the worker. */
export function getForwardDedupeStats(): { tracked: number; done: number; retry: number } {
  const entries = Object.values(load());
  return {
    tracked: entries.length,
    done: entries.filter((e) => e.status === "done").length,
    retry: entries.filter((e) => e.status === "retry").length,
  };
}
