import type { WorkerStatus } from "../types";
import { getWorkerStatus } from "./state";

function normalizeJid(jid: string): string {
  return jid.trim().toLowerCase();
}

/** Snapshot of connection/QR/channel state for GET /status, excluding already-monitored JIDs from discoveredChannels. */
export function readStatus(): WorkerStatus & { totalDiscovered: number; monitoredCount: number } {
  const status = getWorkerStatus();
  const selectedJids = Array.isArray(status.selectedJids) ? status.selectedJids : [];
  const rawDiscovered = Array.isArray(status.discoveredChannels) ? status.discoveredChannels : [];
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
