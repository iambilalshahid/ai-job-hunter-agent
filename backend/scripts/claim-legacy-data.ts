// Give the data created before multi-user auth (profile, jobs, applications, resume files)
// to ONE account. Rows without an owner are invisible to every user until this runs.
// It is a manual step on purpose: with open signup, "the first account" could be a stranger.
//
// Usage (from backend/):  bun scripts/claim-legacy-data.ts <username> [--dry-run]
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import { RESUMES_DIR, userResumesDir } from "../src/services/resume.service";
import type { ResumeRecord } from "../src/types";

const username = process.argv[2]?.trim().toLowerCase();
const dryRun = process.argv.includes("--dry-run");
if (!username) {
  console.error("Usage: bun scripts/claim-legacy-data.ts <username> [--dry-run]");
  process.exit(1);
}

const user = await prisma.user.findUnique({ where: { username } });
if (!user) {
  console.error(`No account named "${username}". Sign up first, then run this.`);
  process.exit(1);
}
const say = (msg: string) => console.log(`${dryRun ? "[dry-run] " : ""}${msg}`);

// 1. Profile: the legacy row replaces the empty one created at signup.
const legacyProfile = await prisma.userProfile.findFirst({ where: { userId: null }, orderBy: { id: "asc" } });
if (legacyProfile) {
  const current = await prisma.userProfile.findUnique({ where: { userId: user.id } });
  say(`profile #${legacyProfile.id} -> ${username}${current ? ` (replaces signup profile #${current.id})` : ""}`);
  if (!dryRun) {
    await prisma.$transaction([
      ...(current ? [prisma.userProfile.delete({ where: { id: current.id } })] : []),
      prisma.userProfile.update({ where: { id: legacyProfile.id }, data: { userId: user.id } }),
    ]);
  }
} else {
  say("no legacy profile");
}

// 2. Jobs: skip posts the account already has (same dedupe hash), they would violate the unique index.
const owned = await prisma.job.findMany({ where: { userId: user.id }, select: { dedupeHash: true } });
const ownedHashes = owned.map((j) => j.dedupeHash);
const jobWhere = { userId: null, dedupeHash: { notIn: ownedHashes } };
const jobCount = await prisma.job.count({ where: jobWhere });
const skippedJobs = await prisma.job.count({ where: { userId: null, dedupeHash: { in: ownedHashes } } });
say(`jobs: ${jobCount} -> ${username}${skippedJobs ? `, ${skippedJobs} skipped (already owned)` : ""}`);
if (!dryRun) await prisma.job.updateMany({ where: jobWhere, data: { userId: user.id } });

// 3. Applications
const appCount = await prisma.application.count({ where: { userId: null } });
say(`applications: ${appCount} -> ${username}`);
if (!dryRun) await prisma.application.updateMany({ where: { userId: null }, data: { userId: user.id } });

// 4. Resume files: data/resumes/index.json + PDFs -> data/resumes/u<id>/
const legacyIndex = `${RESUMES_DIR}/index.json`;
if (existsSync(legacyIndex)) {
  const legacy = JSON.parse(readFileSync(legacyIndex, "utf8")) as ResumeRecord[];
  const dir = userResumesDir(user.id);
  const targetIndex = `${dir}/index.json`;
  const existing = existsSync(targetIndex) ? (JSON.parse(readFileSync(targetIndex, "utf8")) as ResumeRecord[]) : [];
  const hasActive = existing.some((r) => r.isActive);
  const merged = [...existing, ...legacy.map((r) => ({ ...r, isActive: hasActive ? false : r.isActive }))];
  const files = readdirSync(RESUMES_DIR, { withFileTypes: true }).filter(
    (f) => f.isFile() && f.name !== "index.json" && !f.name.endsWith(".tmp"),
  );
  say(`resumes: ${legacy.length} index entries and ${files.length} files -> ${dir}`);
  if (!dryRun) {
    mkdirSync(dir, { recursive: true });
    for (const f of files) renameSync(`${RESUMES_DIR}/${f.name}`, `${dir}/${f.name}`);
    writeFileSync(targetIndex, JSON.stringify(merged, null, 2));
    renameSync(legacyIndex, `${RESUMES_DIR}/index.claimed-by-u${user.id}.json`);
  }
} else {
  say("no legacy resume index");
}

say("done");
process.exit(0);
