import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";

const INGEST_URL = process.env.INGEST_URL ?? "http://localhost:4000/api/jobs/ingest";
const INGEST_API_KEY = process.env.INGEST_API_KEY ?? "";
const TARGET_JIDS = new Set(
  (process.env.TARGET_JIDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState("./auth_info");
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", ({ connection, lastDisconnect, qr }) => {
    if (qr) qrcode.generate(qr, { small: true });

    if (connection === "open") {
      console.log("WhatsApp connected. Watching:", TARGET_JIDS.size ? [...TARGET_JIDS] : "ALL (discovery mode)");
    }

    if (connection === "close") {
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } })?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        console.log("Reconnecting...");
        start();
      } else {
        console.log("Logged out. Delete ./auth_info and restart to scan QR.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      const jid = msg.key.remoteJid;
      if (!jid || msg.key.fromMe) continue;

      // Discovery mode when TARGET_JIDS is empty: log JIDs so user can copy the 2 channel IDs.
      if (TARGET_JIDS.size === 0) {
        console.log(`[JID] ${jid}`);
        continue;
      }

      if (!TARGET_JIDS.has(jid)) continue;

      const rawText =
        msg.message?.conversation ??
        msg.message?.extendedTextMessage?.text ??
        msg.message?.imageMessage?.caption ??
        msg.message?.documentMessage?.caption ??
        "";

      if (!rawText.trim()) continue;

      try {
        const res = await fetch(INGEST_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(INGEST_API_KEY ? { "x-api-key": INGEST_API_KEY } : {}),
          },
          body: JSON.stringify({
            source: "WHATSAPP",
            sourceRef: jid,
            rawText: rawText.trim(),
          }),
        });
        console.log(`Forwarded from ${jid} -> ${res.status}`);
      } catch (err) {
        console.error("Ingest failed:", err);
      }
    }
  });
}

start();
