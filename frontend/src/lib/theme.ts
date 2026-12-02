import { Store, useStore } from "@tanstack/react-store";
import { get, set } from "idb-keyval";
import { flushSync } from "react-dom";

export type ThemeMode = "light" | "dark";
export type PaletteMode = "mono" | "pastel" | "ocean" | "sage";

export const THEME_STORAGE_KEY = "ai-job-agent:theme";
export const PALETTE_STORAGE_KEY = "ai-job-agent:palette";

const LIGHT_THEME_COLOR = "#fafafa";
const DARK_THEME_COLOR = "#09090b";

interface ViewTransitionLike {
  ready: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

export const themeStore = new Store<ThemeMode>("light");
export const paletteStore = new Store<PaletteMode>("mono");

const isThemeMode = (value: unknown): value is ThemeMode =>
  value === "light" || value === "dark";

const isPaletteMode = (value: unknown): value is PaletteMode =>
  value === "mono" || value === "pastel" || value === "ocean" || value === "sage";

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", mode === "dark");
  document.documentElement.setAttribute("data-theme", mode);
  document.documentElement.style.colorScheme = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", mode === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}

export function applyPalette(palette: PaletteMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-palette", palette);
}

export async function hydrateTheme(): Promise<ThemeMode> {
  let mode: ThemeMode = "light";
  let palette: PaletteMode = "mono";
  try {
    const [storedTheme, storedPalette] = await Promise.all([
      get<unknown>(THEME_STORAGE_KEY),
      get<unknown>(PALETTE_STORAGE_KEY),
    ]);
    if (isThemeMode(storedTheme)) mode = storedTheme;
    if (isPaletteMode(storedPalette)) palette = storedPalette;
  } catch (error) {
    console.error("Failed to read theme from idb-keyval", error);
  }

  applyTheme(mode);
  applyPalette(palette);
  themeStore.setState(() => mode);
  paletteStore.setState(() => palette);
  return mode;
}

export async function setPalette(palette: PaletteMode): Promise<void> {
  applyPalette(palette);
  paletteStore.setState(() => palette);
  try {
    await set(PALETTE_STORAGE_KEY, palette);
  } catch (error) {
    console.error("Failed to persist palette to idb-keyval", error);
  }
}

export async function setTheme(mode: ThemeMode): Promise<void> {
  applyTheme(mode);
  themeStore.setState(() => mode);
  try {
    await set(THEME_STORAGE_KEY, mode);
  } catch (error) {
    console.error("Failed to persist theme to idb-keyval", error);
  }
}

export async function toggleThemeWithTransition(
  buttonEl?: HTMLElement | null,
): Promise<ThemeMode> {
  const next: ThemeMode = themeStore.state === "dark" ? "light" : "dark";

  if (typeof document === "undefined" || typeof window === "undefined") {
    await setTheme(next);
    return next;
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as DocumentWithViewTransition;

  if (prefersReducedMotion || typeof doc.startViewTransition !== "function") {
    await setTheme(next);
    return next;
  }

  const rect = buttonEl?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const transition = doc.startViewTransition(() => {
    flushSync(() => {
      applyTheme(next);
      themeStore.setState(() => next);
    });
  });

  try {
    await transition.ready;
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 450,
        easing: "ease-in-out",
        pseudoElement: "::view-transition-new(root)",
      },
    );
  } catch {
    // Transition skipped or interrupted; theme DOM state is already applied.
  }

  try {
    await set(THEME_STORAGE_KEY, next);
  } catch (error) {
    console.error("Failed to persist theme to idb-keyval", error);
  }

  return next;
}

export function useTheme() {
  const theme = useStore(themeStore, (state) => state);
  const palette = useStore(paletteStore, (state) => state);
  return {
    theme,
    palette,
    setTheme,
    setPalette,
    toggleTheme: toggleThemeWithTransition,
  };
}
