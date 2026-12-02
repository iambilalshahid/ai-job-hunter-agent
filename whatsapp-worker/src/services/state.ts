import type { DiscoveredChannel, WorkerStatus } from "../types";
import { loadInitialJids } from "./jids";

// Shared worker state. Original entrypoint kept these as module-level variables.
let targetJids = loadInitialJids();
let discoveredChannels: DiscoveredChannel[] = [];
let currentQr: string | null = null;
let isConnected = false;

export function getTargetJids(): Set<string> {
  return targetJids;
}

export function replaceTargetJids(jids: Set<string>): void {
  targetJids = jids;
}

export function getDiscoveredChannels(): DiscoveredChannel[] {
  return discoveredChannels;
}

export function replaceDiscoveredChannels(channels: DiscoveredChannel[]): void {
  discoveredChannels = channels;
}

export function getCurrentQr(): string | null {
  return currentQr;
}

export function setCurrentQr(qr: string | null): void {
  currentQr = qr;
}

export function isWorkerConnected(): boolean {
  return isConnected;
}

export function setConnected(value: boolean): void {
  isConnected = value;
}

export function resetSessionState(): void {
  isConnected = false;
  currentQr = null;
  discoveredChannels = [];
}

export function getWorkerStatus(): WorkerStatus {
  return {
    connected: isConnected,
    qr: currentQr,
    selectedJids: [...targetJids],
    channels: discoveredChannels,
  };
}
