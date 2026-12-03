/**
 * Only same-app absolute paths are valid post-login targets. Anything that could
 * become an open redirect (`https://evil.com`, `//evil.com`, `/\evil.com`) is
 * dropped, and bouncing back to an auth screen would loop, so that is dropped too.
 */
export function safeInternalRedirect(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const target = value.trim();
  if (!target.startsWith("/")) return null;
  if (target.startsWith("//") || target.includes("\\")) return null;

  const path = target.split(/[?#]/, 1)[0] ?? "";
  if (path === "/login" || path === "/register") return null;
  return target;
}

/** Reads `?redirect=` from a router href/path without trusting it. */
export function readRedirect(href: string): string | null {
  try {
    const url = new URL(href, "http://local.invalid");
    return safeInternalRedirect(url.searchParams.get("redirect"));
  } catch {
    return null;
  }
}
