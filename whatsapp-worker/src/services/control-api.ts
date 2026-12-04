import { WORKER_CORS_ORIGINS, WORKER_HOST, WORKER_PORT } from "../config/env";
import { parseAddByLinkInput, parseChannelJids } from "../validation";
import { addChannelByLink, logoutClient, refreshChannels, saveChannels } from "./channels";
import { getTargetJids } from "./state";
import { readStatus } from "./status";

const allowedOrigins = new Set(WORKER_CORS_ORIGINS);

/**
 * QA-067: DNS-rebinding guard. A page on evil.example that rebinds its name to 127.0.0.1
 * makes same-origin requests WITHOUT an Origin header, but its Host header is still
 * evil.example:<port>. Only loopback names (and an explicit WORKER_HOST) are accepted.
 */
const allowedHostNames = new Set(["localhost", "127.0.0.1", "[::1]"]);
if (WORKER_HOST && !["0.0.0.0", "::", "[::]"].includes(WORKER_HOST)) {
  allowedHostNames.add(WORKER_HOST.includes(":") && !WORKER_HOST.startsWith("[") ? `[${WORKER_HOST}]` : WORKER_HOST.toLowerCase());
}
const allowedHosts = new Set<string>();
for (const name of allowedHostNames) {
  allowedHosts.add(name);
  allowedHosts.add(`${name}:${WORKER_PORT}`);
}

function isAllowedHost(host: string | null): boolean {
  return host !== null && allowedHosts.has(host.trim().toLowerCase());
}

/**
 * QA-046: CORS is an allowlist, not "*". A request that carries an Origin header
 * that is not allowed is refused before any route runs (this also blocks no-cors
 * POSTs such as a hidden form hitting /logout). Requests without Origin (curl,
 * server-side tools on this machine) are allowed; the loopback bind keeps LAN out.
 */
function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json", Vary: "Origin" };
  if (origin && allowedOrigins.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET,POST,DELETE,OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
  }
  return headers;
}

/** Control API on 4001, unchanged route set and response shapes. */
export function startControlApi(client: any): void {
  Bun.serve({
    hostname: WORKER_HOST,
    port: WORKER_PORT,
    async fetch(req) {
      const origin = req.headers.get("origin");
      const headers = corsHeaders(origin);
      if (!isAllowedHost(req.headers.get("host"))) {
        return new Response(JSON.stringify({ error: "Host not allowed" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (origin && !allowedOrigins.has(origin)) {
        return new Response(JSON.stringify({ error: "Origin not allowed" }), { status: 403, headers });
      }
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
