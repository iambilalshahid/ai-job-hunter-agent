import { Store } from "@tanstack/react-store";
import type { ViewMode } from "@/types";

/**
 * Ephemeral, non-shareable UI state only.
 * Shareable state (status filter + apply target) lives in the URL, never here.
 */
interface UiState {
  searchQuery: string;
  viewMode: ViewMode;
}

export const uiStore = new Store<UiState>({
  searchQuery: "",
  viewMode: "grid",
});

export const setSearchQuery = (searchQuery: string) =>
  uiStore.setState((prev) => ({ ...prev, searchQuery }));

export const setViewMode = (viewMode: ViewMode) =>
  uiStore.setState((prev) => ({ ...prev, viewMode }));
