import qrcode from "qrcode-terminal";
import { Client, LocalAuth } from "whatsapp-web.js";
import { WORKER_PORT } from "../config/env";
import { refreshChannels } from "./channels";
import { getMessageId } from "./forward-dedupe";
import { forwardJob } from "./forwarding";
import { getDiscoveredChannels, getTargetJids, replaceDiscoveredChannels, setConnected, setCurrentQr } from "./state";

export const client = new Client({
  authStrategy: new LocalAuth({ dataPath: "./.wwebjs_auth" }),
  puppeteer: {
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

export function registerClientEvents(): void {
  client.on("qr", (qr) => {
    setCurrentQr(qr);
    setConnected(false);
    qrcode.generate(qr, { small: true });
  });

  client.on("ready", async () => {
    setCurrentQr(null);
    setConnected(true);
    await refreshChannels(client);
    console.log(`WhatsApp ready (${getDiscoveredChannels().length} channels/groups). Worker on http://localhost:${WORKER_PORT}`);
  });

  client.on("disconnected", () => {
    setConnected(false);
    replaceDiscoveredChannels([]);
  });

  client.on("message_create", async (msg: any) => {
    const targetJids = getTargetJids();
    const jid = targetJids.has(msg.from) ? msg.from : targetJids.has(msg.to) ? msg.to : null;
    if (!jid) return;

    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;

    if (msg.hasMedia) {
      try {
        const media = await msg.downloadMedia();
        if (
          media?.data &&
          typeof media.mimetype === "string" &&
          media.mimetype.startsWith("image/") &&
          Buffer.from(media.data, "base64").length < 5 * 1024 * 1024
        ) {
          imageBase64 = media.data;
          imageMimeType = media.mimetype;
        }
      } catch (err) {
        console.error("Failed to download WhatsApp media:", err);
      }
    }

    if (!msg.body && !imageBase64) return;

    const isChannel = jid.endsWith("@newsletter");
    const isGroup = jid.endsWith("@g.us");
    let sourceSubType: "CHANNEL" | "COMMUNITY" | "GROUP" | "DIRECT" = isChannel
      ? "CHANNEL"
      : isGroup
        ? "GROUP"
        : "DIRECT";
    let sourceName = isChannel ? "WhatsApp Channel" : isGroup ? "WhatsApp Group" : "WhatsApp Direct";

    try {
      const chat = await msg.getChat();
      if (chat?.isAnnouncement || chat?.groupMetadata?.isParentGroup) {
        sourceSubType = "COMMUNITY";
      }
      const rawName = typeof chat?.name === "string" ? chat.name.trim() : "";
      if (rawName && !rawName.endsWith("@g.us") && !rawName.endsWith("@newsletter")) {
        sourceName = rawName;
      }
    } catch {
      // keep clean fallback
    }

    await forwardJob(jid, msg.body ?? "", {
      imageBase64,
      imageMimeType,
      sourceSubType,
      sourceName,
      messageId: getMessageId(msg),
    });
  });
}
