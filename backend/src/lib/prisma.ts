import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../../generated/prisma/client";
import { env } from "../config/env";

// libsql adapter, because Bun can't load better-sqlite3's native driver.
const adapter = new PrismaLibSql({
  url: env.DATABASE_URL,
  authToken: env.TURSO_AUTH_TOKEN,
});

export const prisma = new PrismaClient({ adapter });
