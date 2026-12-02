import {getPreference, setPreference} from "./db";
import {isAppLocale} from "@/i18n";
import {applyLocaleToDocument, preferencesStore, setLocale} from "@/store/preferences-store";
import {resumeStore, setViewingResumeId} from "@/store/resume-store";
import {setSearchQuery, setViewMode, uiStore} from "@/store/ui-store";
import {setChannelInput, setDraftJids, whatsappStore} from "@/store/whatsapp-store";
import type {ViewMode} from "@/types";

const isViewMode = (value: unknown): value is ViewMode => value === "grid" || value === "table";
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/** Hydrate once, before React mounts. Only UI preferences are read from IndexedDB. */
export async function hydrateUiState(): Promise<void> {
  const [viewMode, recentSearch, draftJids, channelInput, resumeViewTarget, language] =
    await Promise.all([
      getPreference("viewMode"),
      getPreference("recentSearch"),
      getPreference("whatsappDraftJids"),
      getPreference("whatsappChannelInput"),
      getPreference("resumeViewTarget"),
      getPreference("language"),
    ]);

  if (isViewMode(viewMode)) setViewMode(viewMode);
  if (typeof recentSearch === "string") setSearchQuery(recentSearch);
  if (isStringList(draftJids)) setDraftJids(draftJids);
  if (typeof channelInput === "string") setChannelInput(channelInput);
  if (typeof resumeViewTarget === "string" || resumeViewTarget === null) {
    setViewingResumeId(resumeViewTarget);
  }
  if (isAppLocale(language)) {
    setLocale(language);
  } else {
    applyLocaleToDocument(preferencesStore.state.locale);
  }
}

/** Store stays the source of truth; IndexedDB is a write-through durable mirror. */
export function startUiPersistenceBridge(): () => void {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const debounced = (key: string, write: () => void) => {
    const existing = timers.get(key);
    if (existing) clearTimeout(existing);
    timers.set(key, setTimeout(write, 200));
  };

  const unsubscribeUi = uiStore.subscribe((state) => {
    void setPreference("viewMode", state.viewMode);
    debounced("recentSearch", () => void setPreference("recentSearch", state.searchQuery));
  });

  const unsubscribeWhatsapp = whatsappStore.subscribe((state) => {
    debounced("whatsappDraftJids", () =>
      void setPreference("whatsappDraftJids", state.draftJids ?? []),
    );
    debounced("whatsappChannelInput", () =>
      void setPreference("whatsappChannelInput", state.channelInput),
    );
  });

  const unsubscribeResume = resumeStore.subscribe((state) => {
    void setPreference("resumeViewTarget", state.viewingResumeId);
  });

  const unsubscribePreferences = preferencesStore.subscribe((state) => {
    void setPreference("language", state.locale);
  });

  return () => {
    unsubscribeUi.unsubscribe();
    unsubscribeWhatsapp.unsubscribe();
    unsubscribeResume.unsubscribe();
    unsubscribePreferences.unsubscribe();
    for (const timer of timers.values()) clearTimeout(timer);
  };
}
