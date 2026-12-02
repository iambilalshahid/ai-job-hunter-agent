import { Store } from "@tanstack/react-store";

/** Draft channel selection is local UI state; saved JIDs come from the worker query. */
interface WhatsAppUiState {
  draftJids: string[] | null;
  channelInput: string;
}

export const whatsappStore = new Store<WhatsAppUiState>({
  draftJids: null,
  channelInput: "",
});

export const setDraftJids = (draftJids: string[] | null) =>
  whatsappStore.setState((prev) => ({ ...prev, draftJids }));

export const setChannelInput = (channelInput: string) =>
  whatsappStore.setState((prev) => ({ ...prev, channelInput }));

export const resetChannelDraft = () =>
  whatsappStore.setState(() => ({ draftJids: null, channelInput: "" }));
