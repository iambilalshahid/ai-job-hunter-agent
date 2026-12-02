import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { JIDS_FILE, TARGET_JIDS } from "../config/env";

export function loadInitialJids(): Set<string> {
  if (existsSync(JIDS_FILE)) {
    try {
      return new Set(JSON.parse(readFileSync(JIDS_FILE, "utf8")) as string[]);
    } catch {
      // ignore corrupt file
    }
  }
  return new Set(
    TARGET_JIDS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function saveJids(jids: Set<string>): void {
  writeFileSync(JIDS_FILE, JSON.stringify([...jids], null, 2));
}
