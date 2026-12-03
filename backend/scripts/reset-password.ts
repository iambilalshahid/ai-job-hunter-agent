/**
 * Offline password reset for when the owner is locked out (no email in the model).
 *
 * Usage, from backend/:
 *   bun scripts/reset-password.ts <username> <new-password>
 *
 * It also invalidates every existing session for that user.
 */
import { prisma } from "../src/lib/prisma";

const [usernameArg, password] = process.argv.slice(2);

if (!usernameArg || !password) {
  console.error("Usage: bun scripts/reset-password.ts <username> <new-password>");
  process.exit(1);
}

if (password.length < 8 || password.length > 128) {
  console.error("Password must be 8-128 characters.");
  process.exit(1);
}

const username = usernameArg.trim().toLowerCase();

const user = await prisma.user.findUnique({ where: { username } });
if (!user) {
  console.error(`No user found for username "${username}".`);
  process.exit(1);
}

const passwordHash = await Bun.password.hash(password, { algorithm: "argon2id" });
await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
await prisma.session.deleteMany({ where: { userId: user.id } });

console.log(`Password updated for "${username}". All sessions were revoked.`);
