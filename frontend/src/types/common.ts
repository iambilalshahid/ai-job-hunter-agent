import type { QueryClient } from "@tanstack/react-query";

export type ViewMode = "grid" | "table";

/** Mirrors GET /api/health; only the readiness flag is consumed by the UI. */
export interface HealthStatus {
  status: string;
}

/** Shared router context: loaders prewarm the TanStack Query cache. */
export interface RouterContext {
  queryClient: QueryClient;
}
