import { WORKER_PORT } from "../config/env";
import { parseAddByLinkInput, parseChannelJids } from "../validation";
import { addChannelByLink, logoutClient, refreshChannels, saveChannels } from "./channels";
import { getTargetJids } from "./state";
import { readStatus } from "./status";

/** Control API on 4001, unchanged route set and response shapes. */
export function startControlApi(client: any): void {
  Bun.serve({
    port: WORKER_PORT,
    async fetch(req) {
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Content-Type": "application/json",
      };
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });

      try {
        const url = new URL(req.url);
        if (req.method === "GET" && url.pathname === "/status") {
          return new Response(JSON.stringify(readStatus()), { headers });
        }

        if (req.method === "POST" && url.pathname === "/refresh") {
          const result = await refreshChannels(client);
          return new Response(
            JSON.stringify({
              ok: true,
              count: result.list.length,
              discoveredCount: result.list.length,
              channels: result.list,
              debug: result.debug,
            }),
            { headers },
          );
        }

        if (req.method === "POST" && url.pathname === "/channels/add-by-link") {
          const raw = parseAddByLinkInput(await req.json());
          if (!raw) return new Response(JSON.stringify({ error: "Input required" }), { status: 400, headers });

          const { channelId, name } = await addChannelByLink(client, raw);
          return new Response(
            JSON.stringify({ ok: true, channelId, name, selectedJids: [...getTargetJids()] }),
            { headers },
          );
        }

        if (req.method === "POST" && url.pathname === "/channels") {
          const body = (await req.json()) as { jids?: unknown; mode?: string };
          const incoming = parseChannelJids(body);
          if (body?.mode === "append") {
            const merged = Array.from(new Set([...getTargetJids(), ...incoming]));
            saveChannels(client, merged);
          } else {
            saveChannels(client, incoming);
          }
          return new Response(JSON.stringify({ selectedJids: [...getTargetJids()] }), { headers });
        }

        if (req.method === "POST" && url.pathname === "/channels/add") {
          const incoming = parseChannelJids(await req.json());
          const merged = Array.from(new Set([...getTargetJids(), ...incoming]));
          saveChannels(client, merged);
          return new Response(JSON.stringify({ selectedJids: [...getTargetJids()] }), { headers });
        }

        if (req.method === "DELETE" && url.pathname.startsWith("/channels/")) {
          const idToRemove = decodeURIComponent(url.pathname.slice("/channels/".length)).trim().toLowerCase();
          const remaining = [...getTargetJids()].filter((j) => j.trim().toLowerCase() !== idToRemove);
          saveChannels(client, remaining);
          return new Response(JSON.stringify({ ok: true, selectedJids: [...getTargetJids()] }), { headers });
        }

        if (req.method === "POST" && url.pathname === "/logout") {
          await logoutClient(client);
          return new Response(JSON.stringify({ ok: true }), { headers });
        }

        return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers });
      } catch (err: any) {
        console.error("Control API error:", err);
        return new Response(
          JSON.stringify({ ok: false, error: err?.message ?? "Internal worker error" }),
          { status: 500, headers },
        );
      }
    },
  });
}
