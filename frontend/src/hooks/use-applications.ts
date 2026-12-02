import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sendApplication } from "@/lib/api";
import { applicationsOptions, queryKeys } from "@/lib/query-options";

export function useApplicationsQuery() {
  return useQuery(applicationsOptions);
}

export function useSendApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      jobId,
      subject,
      body,
    }: {
      jobId: number;
      subject: string;
      body: string;
    }) => sendApplication(jobId, subject, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allJobs });
      void queryClient.invalidateQueries({ queryKey: queryKeys.applications });
    },
  });
}

export function useRefreshApplications() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.applications });
}
