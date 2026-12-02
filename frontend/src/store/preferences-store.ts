import { Store } from "@tanstack/react-store";
import type { AppLocale, TextDir } from "@/i18n/types";

const LOCALE_DIR: Record<AppLocale, TextDir> = {
  en: "ltr",
  de: "ltr",
  ar: "rtl",
  fr: "ltr",
};

interface PreferencesState {
  locale: AppLocale;
}

export const preferencesStore = new Store<PreferencesState>({
  locale: "en",
});

export function applyLocaleToDocument(locale: AppLocale): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = LOCALE_DIR[locale];
}

export function setLocale(locale: AppLocale): void {
  preferencesStore.setState((prev) => ({ ...prev, locale }));
  applyLocaleToDocument(locale);
}
