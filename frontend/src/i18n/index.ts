import { useStore } from "@tanstack/react-store";
import { ar } from "./ar";
import { de } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import type { AppLocale, LocaleMeta, TextDir, TranslationDict } from "./types";
import { preferencesStore, setLocale } from "@/store/preferences-store";

export type { AppLocale, LocaleMeta, TextDir, TranslationDict } from "./types";

export const SUPPORTED_LOCALES = ["en", "de", "ar", "fr"] as const;

export const LOCALE_META: Record<AppLocale, LocaleMeta> = {
  en: {
    code: "en",
    label: "English",
    nativeLabel: "English",
    dir: "ltr",
  },
  de: {
    code: "de",
    label: "German",
    nativeLabel: "Deutsch",
    dir: "ltr",
  },
  ar: {
    code: "ar",
    label: "Arabic",
    nativeLabel: "العربية",
    dir: "rtl",
  },
  fr: {
    code: "fr",
    label: "French",
    nativeLabel: "Français",
    dir: "ltr",
  },
};

const TRANSLATIONS: Record<AppLocale, TranslationDict> = {
  en,
  de,
  ar,
  fr,
};

export function isAppLocale(value: unknown): value is AppLocale {
  return value === "en" || value === "de" || value === "ar" || value === "fr";
}

export function getDirection(locale: AppLocale): TextDir {
  return LOCALE_META[locale].dir;
}

export function getTranslations(locale: AppLocale): TranslationDict {
  return TRANSLATIONS[locale];
}

export function useI18n() {
  const locale = useStore(preferencesStore, (state) => state.locale);
  const dir = getDirection(locale);
  const t = getTranslations(locale);

  return {
    locale,
    dir,
    setLocale,
    t,
    locales: LOCALE_META,
    supportedLocales: SUPPORTED_LOCALES,
  };
}
