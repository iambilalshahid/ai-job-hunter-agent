import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {useStore} from "@tanstack/react-store";
import {
  activateResume,
  deleteIntroVideo,
  deleteResume,
  fetchResumeStatus,
  reanalyzeResume,
  updateResumeProfile,
  updateResumeSkills,
  uploadIntroVideo,
  uploadResume,
} from "@/lib/api";
import type {ResumeMeta} from "@/types";
import {queryKeys, resumesOptions} from "@/lib/query-options";
import {resetUploadInput, resumeStore, setSelectedFile, setViewingResumeId} from "@/store/resume-store";

export function useResumesQuery() {
  return useQuery(resumesOptions);
}

/** Preview state is shared through the store so upload and modal never prop-drill. */
export function useResumeView() {
  const query = useResumesQuery();
  const selectedFile = useStore(resumeStore, (s) => s.selectedFile);
  const viewingResumeId = useStore(resumeStore, (s) => s.viewingResumeId);
  const resumes = query.data ?? [];

  return {
    ...query,
    resumes,
    activeResume: resumes.find((resume) => resume.isActive),
    selectedFile,
    viewingResume: resumes.find((resume) => resume.id === viewingResumeId) ?? null,
  };
}

export function useSelectResumeFile() {
  return async (file: File) => {
    const previous = resumeStore.state.selectedFile;
    if (previous?.url) URL.revokeObjectURL(previous.url);
    const url = URL.createObjectURL(file);
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    setSelectedFile({file, url, base64: btoa(binary)});
  };
}

export function useCancelResumePreview() {
  return () => {
    const current = resumeStore.state.selectedFile;
    if (current?.url) URL.revokeObjectURL(current.url);
    setSelectedFile(null);
    resetUploadInput();
  };
}

function useInvalidateResumes() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({queryKey: queryKeys.resumes});
}

export function useUploadResumeMutation() {
  const invalidate = useInvalidateResumes();
  const cancelPreview = useCancelResumePreview();
  return useMutation({
    mutationFn: ({filename, contentBase64}: {filename: string; contentBase64: string}) =>
      uploadResume(filename, contentBase64),
    onSuccess: () => {
      cancelPreview();
      invalidate();
    },
  });
}

export function useUpdateResumeSkillsMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: ({id, skills}: {id: string; skills: string[]}) =>
      updateResumeSkills(id, skills),
    onSuccess: invalidate,
  });
}

export function useActivateResumeMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: (id: string) => activateResume(id),
    onSuccess: invalidate,
  });
}

export function useDeleteResumeMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: (id: string) => deleteResume(id),
    onSuccess: (_data, id) => {
      if (resumeStore.state.viewingResumeId === id) setViewingResumeId(null);
      invalidate();
    },
  });
}

export function useResumeStatusQuery(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["resume-status", id],
    queryFn: () => fetchResumeStatus(id!),
    enabled: Boolean(id) && enabled,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "completed" || status === "failed" ? false : 2000;
    },
  });
}

export function useUpdateResumeProfileMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: ({
      id,
      profile,
    }: {
      id: string;
      profile: Partial<
        Pick<
          ResumeMeta,
          "introSummary" | "primaryRole" | "yearsOfExperience" | "experiences" | "projects" | "certificates" | "skills"
        >
      >;
    }) => updateResumeProfile(id, profile),
    onSuccess: invalidate,
  });
}

export function useReanalyzeResumeMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: (id: string) => reanalyzeResume(id),
    onSuccess: invalidate,
  });
}

export function useUploadIntroVideoMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => uploadIntroVideo(id, file),
    onSuccess: invalidate,
  });
}

export function useDeleteIntroVideoMutation() {
  const invalidate = useInvalidateResumes();
  return useMutation({
    mutationFn: (id: string) => deleteIntroVideo(id),
    onSuccess: invalidate,
  });
}
