import {Store} from "@tanstack/react-store";
import type {ResumePreview} from "@/types";

/** Preview state is transient; resume records themselves are server state. */
interface ResumeUiState {
  selectedFile: ResumePreview | null;
  viewingResumeId: string | null;
  uploadInputNonce: number;
}

export const resumeStore = new Store<ResumeUiState>({
  selectedFile: null,
  viewingResumeId: null,
  uploadInputNonce: 0,
});

export const setSelectedFile = (selectedFile: ResumePreview | null) =>
  resumeStore.setState((prev) => ({...prev, selectedFile}));

export const setViewingResumeId = (viewingResumeId: string | null) =>
  resumeStore.setState((prev) => ({...prev, viewingResumeId}));

export const resetUploadInput = () =>
  resumeStore.setState((prev) => ({...prev, uploadInputNonce: prev.uploadInputNonce + 1}));
