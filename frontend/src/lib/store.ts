import { Store } from "@tanstack/react-store";
import type { Job } from "./api";

export const uiStore = new Store<{
  statusFilter: string;
  selectedJob: Job | null;
}>({
  statusFilter: "ALL",
  selectedJob: null,
});

export const setStatusFilter = (statusFilter: string) =>
  uiStore.setState((prev) => ({ ...prev, statusFilter }));

export const setSelectedJob = (selectedJob: Job | null) =>
  uiStore.setState((prev) => ({ ...prev, selectedJob }));
