import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  changePassword,
  fetchAuthConfig,
  fetchMe,
  login,
  logout,
  register,
} from "@/lib/api";

export const authKeys = {
  me: ["auth", "me"] as const,
  config: ["auth", "config"] as const,
};

/**
 * The httpOnly session cookie is the source of truth: there is deliberately no
 * auth state in localStorage. `null` means signed out.
 */
export const meQuery = queryOptions({
  queryKey: authKeys.me,
  queryFn: fetchMe,
  staleTime: 60_000,
  retry: false,
});

export const authConfigQuery = queryOptions({
  queryKey: authKeys.config,
  queryFn: fetchAuthConfig,
  staleTime: 30_000,
  retry: false,
});

export function useMeQuery() {
  return useQuery(meQuery);
}

export function useAuthConfigQuery() {
  return useQuery(authConfigQuery);
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(authKeys.me, user);
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: register,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(authKeys.me, user);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      // Drop every cached response so the next user never sees the old one.
      queryClient.clear();
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({ mutationFn: changePassword });
}
