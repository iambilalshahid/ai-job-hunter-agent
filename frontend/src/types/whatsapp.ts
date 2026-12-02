export interface WhatsAppChannel {
  id: string;
  name: string;
  type: "channel" | "group";
  avatar?: string | null;
}

export interface WhatsAppStatus {
  connected: boolean;
  qr: string | null;
  selectedJids: string[];
  channels: WhatsAppChannel[];
}
