/** A channel/group discovered from the logged-in WhatsApp client. */
export type DiscoveredChannel = {
  id: string;
  name: string;
  type: "channel" | "group";
  avatar?: string | null;
};

/** GET /status payload consumed by the frontend. */
export type WorkerStatus = {
  connected: boolean;
  qr: string | null;
  selectedJids: string[];
  channels: DiscoveredChannel[];
};

export type RefreshDebug = Record<string, any>;

export type RefreshResponse = {
  ok: true;
  count: number;
  channels: DiscoveredChannel[];
  debug: RefreshDebug;
};

export type AddChannelByLinkResponse = {
  ok: true;
  channelId: string;
  name: string;
  selectedJids: string[];
};

export type SaveChannelsResponse = { selectedJids: string[] };
