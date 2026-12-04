// Apply Prisma migrations to a Turso (libsql://) database.
// `prisma migrate deploy` does not support Turso, so this replays each
// prisma/migrations/*/migration.sql in order and records what it applied in
// `_turso_migrations`, so running it again only applies new migrations.
//
// Usage (from backend/, with DATABASE_URL + TURSO_AUTH_TOKEN in .env):
//   bun prisma/migrate-turso.ts
import { createClient } from "@libsql/client";
import { readdirSync, readFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("libsql://") && !url.startsWith("https://")) {
  console.error("DATABASE_URL is not a Turso URL. For a local file DB use: bun run db:deploy");
  process.exit(1);
}

const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

await db.execute(
  "CREATE TABLE IF NOT EXISTS _turso_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
);
const done = new Set((await db.execute("SELECT name FROM _turso_migrations")).rows.map((r) => String(r.name)));

const dirs = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

let applied = 0;
for (const name of dirs) {
  if (done.has(name)) continue;
  const sql = readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8");
  try {
    await db.executeMultiple(sql);
    await db.execute({ sql: "INSERT INTO _turso_migrations (name) VALUES (?)", args: [name] });
    console.log("applied", name);
    applied++;
  } catch (err) {
    console.error(`FAILED ${name}:`, err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

console.log(applied ? `Done: ${applied} migration(s) applied.` : "Already up to date.");
