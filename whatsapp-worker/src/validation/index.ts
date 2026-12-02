/**
 * Control-API payload parsing. Kept dependency-free: zod is only a transitive
 * dependency here, so adding it to this package would change user-owned
 * package.json/bun.lock. Valid inputs behave exactly as before.
 */

export function parseAddByLinkInput(body: unknown): string {
  const input = (body as { input?: unknown } | null)?.input;
  return typeof input === "string" ? input.trim() : "";
}

export function parseChannelJids(body: unknown): string[] {
  const jids = (body as { jids?: unknown } | null)?.jids;
  if (!Array.isArray(jids)) return [];
  return jids.filter((jid): jid is string => typeof jid === "string").map((jid) => jid.trim()).filter(Boolean);
}
