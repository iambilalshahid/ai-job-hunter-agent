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
// Avatars are cosmetic: fetched after the list is published, a few at a time, each capped.
const AVATAR_CONCURRENCY = 4;
const AVATAR_TIMEOUT_MS = 4_000;

function unmonitoredOf(list: DiscoveredChannel[]): DiscoveredChannel[] {
  const monitoredSet = new Set([...getTargetJids()].map((j) => j.trim().toLowerCase()));
  return list.filter((ch) => !monitoredSet.has(ch.id.trim().toLowerCase()));
}

export async function refreshChannels(client: any): Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        runRefresh(client),
        new Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }>((resolve) => {
          // The cache is published as soon as the chat list is read, so this is
          // only empty when WhatsApp itself did not answer in time.
          timer = setTimeout(() => {
            resolve({
              list: unmonitoredOf(getDiscoveredChannels()),
              debug: { chatsError: `Refresh timed out after ${REFRESH_TIMEOUT_MS / 1000}s` },
            });
          }, REFRESH_TIMEOUT_MS);
        }),
      ]);
    } finally {
      clearTimeout(timer);
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

async function runRefresh(client: any): Promise<{ list: DiscoveredChannel[]; debug: RefreshDebug }> {
  const list: DiscoveredChannel[] = [];
  const debug: RefreshDebug = {};
  const seen = new Set<string>();
  // Keep avatars we already know, so a rescan shows them immediately.
  const knownAvatars = new Map(getDiscoveredChannels().map((ch) => [ch.id, ch.avatar ?? null]));

  // Both calls are independent; run them together instead of back to back.
  const [channelsResult, chatsResult] = await Promise.allSettled([client.getChannels(), client.getChats()]);

  if (channelsResult.status === "fulfilled") {
    const channels = channelsResult.value ?? [];
    debug.channelsCount = channels.length;
    for (const ch of channels) {
      const id = ch.id?._serialized;
      if (id && !seen.has(id)) {
        seen.add(id);
        list.push({ id, name: ch.name || (ch as any).formattedTitle || id, type: "channel", avatar: knownAvatars.get(id) ?? null });
      }
    }
  } else {
    const err: any = channelsResult.reason;
    debug.channelsError = err?.message || String(err);
    console.error("getChannels error:", err);
  }

  if (chatsResult.status === "fulfilled") {
    const chats = chatsResult.value ?? [];
    debug.chatsCount = chats.length;
    debug.sampleChatIds = chats.slice(0, 10).map((c: any) => ({ id: c.id?._serialized, name: c.name, isGroup: c.isGroup }));
    for (const c of chats) {
      const id = c.id?._serialized;
      if (!id || seen.has(id)) continue;
      const isNewsletter = id.includes("@newsletter") || (c as any).isChannel;
      const isGrp = c.isGroup || id.includes("@g.us");
      if (isNewsletter || isGrp) {
        seen.add(id);
        list.push({
          id,
          name: c.name || (c as any).formattedTitle || id,
          type: isNewsletter ? "channel" : "group",
          avatar: knownAvatars.get(id) ?? null,
        });
      }
    }
  } else {
    const err: any = chatsResult.reason;
    debug.chatsError = err?.message || String(err);
    console.error("getChats error:", err);
  }

  // Both lookups failed: keep the last good list instead of wiping it.
  if (channelsResult.status === "rejected" && chatsResult.status === "rejected") {
    return { list: unmonitoredOf(getDiscoveredChannels()), debug };
  }

  // Keep channels added by link that WhatsApp did not list (yet).
  for (const ch of getDiscoveredChannels()) {
    if (!seen.has(ch.id) && getTargetJids().has(ch.id)) list.push(ch);
  }

  replaceDiscoveredChannels(list);
  void fillAvatars(client, list);
  return { list: unmonitoredOf(list), debug };
}

/** Fills missing avatars in place on the published list; never blocks a refresh. */
async function fillAvatars(client: any, list: DiscoveredChannel[]): Promise<void> {
  const queue = list.filter((ch) => !ch.avatar);
  const worker = async () => {
    for (let ch = queue.shift(); ch; ch = queue.shift()) {
      try {
        const url = await Promise.race([
          client.getProfilePicUrl(ch.id),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), AVATAR_TIMEOUT_MS)),
        ]);
        if (typeof url === "string" && url) ch.avatar = url;
      } catch {
        // no avatar is fine
      }
    }
  };
  await Promise.all(Array.from({ length: AVATAR_CONCURRENCY }, worker));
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
