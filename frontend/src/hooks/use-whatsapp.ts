import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useStore } from "@tanstack/react-store";
import {
  addWhatsappChannelByLink,
  logoutWhatsapp,
  refreshWhatsappChannels,
  saveWhatsappChannels,
} from "@/lib/api";
import { queryKeys, whatsappStatusOptions } from "@/lib/query-options";
import {
  resetChannelDraft,
  setChannelInput,
  setDraftJids,
  whatsappStore,
} from "@/store/whatsapp-store";

export function useWhatsappStatusQuery() {
  return useQuery(whatsappStatusOptions);
}

/** Worker data + local draft selection, consumed by both WhatsApp panels. */
export function useWhatsappView() {
  const query = useWhatsappStatusQuery();
  const draftJids = useStore(whatsappStore, (s) => s.draftJids);
  const channelInput = useStore(whatsappStore, (s) => s.channelInput);

  const channels = query.data?.channels ?? [];
  const savedJids = query.data?.selectedJids ?? [];
  const selected = draftJids ?? savedJids;
  const savedChannels = channels.filter((channel) => savedJids.includes(channel.id));
  const allSelected = channels.length > 0 && channels.every((channel) => selected.includes(channel.id));
  const hasUnsavedChanges =
    draftJids !== null &&
    (draftJids.length !== savedJids.length || draftJids.some((id) => !savedJids.includes(id)));

  return {
    ...query,
    channels,
    savedJids,
    savedChannels,
    selected,
    allSelected,
    hasUnsavedChanges,
    draftJids,
    channelInput,
    setChannelInput,
    toggleJid: (jid: string) =>
      setDraftJids(selected.includes(jid) ? selected.filter((id) => id !== jid) : [...selected, jid]),
    toggleSelectAll: () => setDraftJids(allSelected ? [] : channels.map((channel) => channel.id)),
  };
}

function useInvalidateWhatsapp() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.whatsappStatus });
}

export function useRefreshChannelsMutation() {
  const invalidate = useInvalidateWhatsapp();
  return useMutation({
    mutationFn: refreshWhatsappChannels,
    onSuccess: invalidate,
  });
}

export function useAddChannelByLinkMutation() {
  const invalidate = useInvalidateWhatsapp();
  return useMutation({
    mutationFn: (input: string) => addWhatsappChannelByLink(input),
    onSuccess: () => {
      setChannelInput("");
      invalidate();
    },
  });
}

export function useSaveChannelsMutation() {
  const invalidate = useInvalidateWhatsapp();
  return useMutation({
    mutationFn: (jids: string[]) => saveWhatsappChannels(jids),
    onSuccess: () => {
      resetChannelDraft();
      invalidate();
    },
  });
}

export function useLogoutWhatsappMutation() {
  const invalidate = useInvalidateWhatsapp();
  return useMutation({
    mutationFn: logoutWhatsapp,
    onSuccess: invalidate,
  });
}
