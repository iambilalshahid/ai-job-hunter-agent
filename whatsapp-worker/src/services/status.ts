import type { WorkerStatus } from "../types";
import { getWorkerStatus } from "./state";

function normalizeJid(jid: string): string {
  return jid.trim().toLowerCase();
}

/**
 * Snapshot of connection/QR/channel state for GET /status.
 * `channels` is every discovered group/channel (the frontend builds the Active list from it);
 * `discoveredChannels` is the same list without the already-monitored JIDs.
 */
export function readStatus(): WorkerStatus & {
  discoveredChannels: WorkerStatus["channels"];
  totalDiscovered: number;
  monitoredCount: number;
} {
  const status = getWorkerStatus();
  const selectedJids = Array.isArray(status.selectedJids) ? status.selectedJids : [];
  const rawDiscovered = Array.isArray(status.channels) ? status.channels : [];
  const monitoredSet = new Set(selectedJids.map(normalizeJid));
  const discoveredChannels = rawDiscovered.filter(
    (ch) => !monitoredSet.has(normalizeJid(ch.id)),
  );

  return {
    ...status,
    selectedJids,
    discoveredChannels,
    totalDiscovered: discoveredChannels.length,
    monitoredCount: selectedJids.length,
  };
}
