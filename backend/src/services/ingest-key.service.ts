import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { HttpError } from "../middlewares/error-handler";

/**
 * Personal ingest keys: `jak_<userId>_<hmac>`. The WhatsApp worker sends one as `x-api-key`,
 * and every job it forwards is stored in, and scored against, that account only.
 * Keys are derived (HMAC of the user id) rather than stored, so there is nothing to leak from the DB.
 */
const PREFIX = "jak";

function secret(): string {
  if (!env.INGEST_KEY_SECRET) {
    throw new HttpError(503, "Ingest keys are not configured on the server (INGEST_KEY_SECRET)");
  }
  return env.INGEST_KEY_SECRET;
}

function signature(userId: number): string {
  return createHmac("sha256", secret()).update(`ingest:${userId}`).digest("base64url").slice(0, 32);
}

export function getIngestKeyForUser(userId: number): string {
  return `${PREFIX}_${userId}_${signature(userId)}`;
}

/** Resolves an `x-api-key` header to the owning account id, or throws 401. */
export async function resolveIngestKey(providedKey: string | undefined): Promise<number> {
  const match = providedKey?.match(/^jak_(\d{1,10})_([A-Za-z0-9_-]{32})$/);
  if (!match) throw new HttpError(401, "Missing or invalid ingest key");

  const userId = Number(match[1]);
  const expected = Buffer.from(signature(userId));
  const given = Buffer.from(match[2] ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new HttpError(401, "Missing or invalid ingest key");
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw new HttpError(401, "Missing or invalid ingest key");
  return user.id;
}
