// Syncs companies.json into the Company table. Safe to re-run: existing URLs are updated, not duplicated.
import { z } from "zod";
import { prisma } from "../src/lib/prisma";
import companiesJson from "../companies.json";

const companiesSchema = z.array(z.object({ name: z.string().min(1), careersUrl: z.url() }));

const companies = companiesSchema.parse(companiesJson);

for (const c of companies) {
  await prisma.company.upsert({
    where: { careersUrl: c.careersUrl },
    update: { name: c.name, active: true },
    create: c,
  });
}

console.log(`Seeded ${companies.length} companies`);
await prisma.$disconnect();
