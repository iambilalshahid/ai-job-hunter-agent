import {openDB, type DBSchema} from "idb";
import type {AppLocale} from "@/i18n/types";
import type {ViewMode} from "@/types";

export type PreferenceKey =
  | "viewMode"
  | "recentSearch"
  | "whatsappDraftJids"
  | "whatsappChannelInput"
  | "resumeViewTarget"
  | "language";

export interface PreferenceMap {
  viewMode: ViewMode;
  recentSearch: string;
  whatsappDraftJids: string[];
  whatsappChannelInput: string;
  resumeViewTarget: string | null;
  language: AppLocale;
}

type PreferenceValue = PreferenceMap[PreferenceKey];

interface UiPreferencesDb extends DBSchema {
  preferences: {
    key: PreferenceKey;
    value: PreferenceValue;
  };
}

const DB_NAME = "ai-job-agent-ui";
const DB_VERSION = 1;

const dbPromise = openDB<UiPreferencesDb>(DB_NAME, DB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("preferences")) db.createObjectStore("preferences");
  },
});

export async function getPreference<K extends PreferenceKey>(key: K): Promise<PreferenceMap[K] | undefined> {
  const db = await dbPromise;
  const value = await db.get("preferences", key);
  return value as PreferenceMap[K] | undefined;
}

export async function setPreference<K extends PreferenceKey>(
  key: K,
  value: PreferenceMap[K],
): Promise<void> {
  const db = await dbPromise;
  await db.put("preferences", value, key);
}
