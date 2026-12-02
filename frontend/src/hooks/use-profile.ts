import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { updateProfilePreferences } from "@/lib/api";
import { profilePreferencesOptions, queryKeys } from "@/lib/query-options";
import type { UpdateProfilePreferencesInput } from "@/types";

export function useProfilePreferencesQuery() {
  return useQuery(profilePreferencesOptions);
}

export function useUpdateProfilePreferencesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateProfilePreferencesInput) => updateProfilePreferences(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.profilePreferences, updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.allJobs });
    },
  });
}
