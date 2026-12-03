import { rmSync } from "node:fs";
import type { DiscoveredChannel, RefreshDebug } from "../types";
import { saveJids } from "./jids";
import { forwardJob } from "./forwarding";
import { getMessageId } from "./forward-dedupe";
import {
  getDiscoveredChannels,
  getTargetJids,
  isWorkerConnected,
  replaceDiscoveredChannels,
  replaceTargetJids,
  resetSessionState,
} from "./state";

let inFlightRefresh: Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }> | null = null;
const REFRESH_TIMEOUT_MS = 15_000;

export async function refreshChannels(client: any): Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    try {
      return await Promise.race([
        runRefresh(client),
        new Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }>((resolve) =>
          setTimeout(() => {
            const monitoredSet = new Set([...getTargetJids()].map((j) => j.trim().toLowerCase()));
            const cached = getDiscoveredChannels().filter((ch) => !monitoredSet.has(ch.id.trim().toLowerCase()));
            resolve({ list: cached, debug: { chatsError: "Refresh timed out after 15s" } });
          }, REFRESH_TIMEOUT_MS),
        ),
      ]);
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

async function runRefresh(client: any): Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }> {
  const list: DiscoveredChannel[] = [];
  const debug: RefreshDebug = {};
  const seen = new Set<string>();

  try {
    const channels = await client.getChannels();
    debug.channelsCount = channels?.length ?? 0;
    for (const ch of channels) {
      const id = ch.id?._serialized;
      if (id && !seen.has(id)) {
        seen.add(id);
        let avatar: string | null = null;
        try {
          avatar = await client.getProfilePicUrl(id);
        } catch {}
        list.push({ id, name: ch.name || (ch as any).formattedTitle || id, type: "channel", avatar });
      }
    }
  } catch (err: any) {
    debug.channelsError = err?.message || String(err);
    console.error("getChannels error:", err);
  }

  try {
    const chats = await client.getChats();
    debug.chatsCount = chats?.length ?? 0;
    debug.sampleChatIds = chats?.slice(0, 10).map((c: any) => ({ id: c.id?._serialized, name: c.name, isGroup: c.isGroup }));
    for (const c of chats) {
      const id = c.id?._serialized;
      if (!id || seen.has(id)) continue;
      const isNewsletter = id.includes("@newsletter") || (c as any).isChannel;
      const isGrp = c.isGroup || id.includes("@g.us");
      if (isNewsletter || isGrp) {
        seen.add(id);
        let avatar: string | null = null;
        try {
          avatar = await client.getProfilePicUrl(id);
        } catch {}
        list.push({
          id,
          name: c.name || (c as any).formattedTitle || id,
          type: isNewsletter ? "channel" : "group",
          avatar,
        });
      }
    }
  } catch (err: any) {
    debug.chatsError = err?.message || String(err);
    console.error("getChats error:", err);
  }

  replaceDiscoveredChannels(list);
  const monitoredSet = new Set([...getTargetJids()].map((j) => j.trim().toLowerCase()));
  const unmonitored = list.filter((ch) => !monitoredSet.has(ch.id.trim().toLowerCase()));
  return { list: unmonitored, debug };
}

export async function addChannelByLink(client: any, raw: string): Promise<{ channelId: string; name: string }> {
  let channelId = raw;
  let name = raw;

  // Extract code if it's a URL like https://whatsapp.com/channel/XXXX
  const match = raw.match(/channel\/([a-zA-Z0-9_-]+)/);
  const code = match ? match[1] : raw.startsWith("0029") ? raw : null;

  if (code) {
    try {
      const meta = await (client as any).getChannelByInviteCode(code);
      if (meta?.id?._serialized) {
        channelId = meta.id._serialized;
        name = meta.name || meta.title || channelId;
      }
    } catch (err: any) {
      console.error("getChannelByInviteCode error:", err);
    }
  }

  if (!channelId.includes("@")) {
    channelId = `${channelId}@newsletter`;
  }

  const targetJids = getTargetJids();
  targetJids.add(channelId);
  saveJids(targetJids);

  // add to discovered if not already there
  if (!getDiscoveredChannels().some((c) => c.id === channelId)) {
    getDiscoveredChannels().push({ id: channelId, name, type: "channel" });
  }

  if (isWorkerConnected()) {
    (async () => {
      try {
        const chat = await client.getChatById(channelId);
        if (chat && typeof (chat as any).fetchMessages === "function") {
          const msgs = await (chat as any).fetchMessages({ limit: 10 });
          for (const m of msgs) {
            if (m.body) await forwardJob(channelId, m.body, { messageId: getMessageId(m) });
          }
        }
      } catch {
        // ignore
      }
    })();
  }

  return { channelId, name };
}

export function saveChannels(client: any, jids: string[]): void {
  replaceTargetJids(new Set(jids.map((s) => s.trim()).filter(Boolean)));
  saveJids(getTargetJids());

  // Backfill last 10 messages from newly selected channels so existing posts are processed too.
  if (isWorkerConnected()) {
    (async () => {
      for (const jid of getTargetJids()) {
        try {
          const chat = await client.getChatById(jid);
          const msgs = await chat.fetchMessages({ limit: 10 });
          for (const m of msgs) {
            if (m.body) await forwardJob(jid, m.body, { messageId: getMessageId(m) });
          }
        } catch {
          // ignore individual channel fetch errors
        }
      }
    })();
  }
}

export async function logoutClient(client: any): Promise<void> {
  await Promise.race([
    client.logout().catch(() => {}),
    new Promise((r) => setTimeout(r, 6000)),
  ]);
  rmSync("./.wwebjs_auth", { recursive: true, force: true });
  resetSessionState();
  client.initialize();
}
