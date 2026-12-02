-- CreateTable
CREATE TABLE "UserProfile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "extractedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "yearsOfExperience" REAL,
    "primaryRole" TEXT,
    "resumeSummary" TEXT,
    "baseCity" TEXT NOT NULL DEFAULT 'Lahore',
    "preferredCitiesJson" TEXT NOT NULL DEFAULT '["Lahore"]',
    "openToAnywhereInPakistan" BOOLEAN NOT NULL DEFAULT false,
    "openToRemote" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Job" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "source" TEXT NOT NULL,
    "sourceRef" TEXT,
    "dedupeHash" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "title" TEXT,
    "companyName" TEXT,
    "location" TEXT,
    "experienceMin" INTEGER,
    "experienceMax" INTEGER,
    "skills" TEXT,
    "applyEmail" TEXT,
    "matchScore" INTEGER,
    "matchReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "sourceType" TEXT NOT NULL DEFAULT 'TEXT',
    "rawImageUrl" TEXT,
    "locationCity" TEXT,
    "workMode" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "requiredSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "matchedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "missingSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "skillMatchScore" INTEGER NOT NULL DEFAULT 0,
    "locationMatchPassed" BOOLEAN NOT NULL DEFAULT true,
    "locationMatchReason" TEXT,
    "overallScore" INTEGER NOT NULL DEFAULT 0,
    "scoreReasoning" TEXT,
    "applyChannel" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "applyUrl" TEXT,
    "scamRiskScore" INTEGER NOT NULL DEFAULT 0,
    "scamFlagsJson" TEXT NOT NULL DEFAULT '[]',
    "isSuspectedScam" BOOLEAN NOT NULL DEFAULT false,
    "tailoredEmailSubject" TEXT,
    "tailoredEmailBody" TEXT,
    "companyId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Job" ("applyEmail", "companyId", "companyName", "createdAt", "dedupeHash", "experienceMax", "experienceMin", "id", "location", "matchReason", "matchScore", "rawText", "skills", "source", "sourceRef", "status", "title", "updatedAt") SELECT "applyEmail", "companyId", "companyName", "createdAt", "dedupeHash", "experienceMax", "experienceMin", "id", "location", "matchReason", "matchScore", "rawText", "skills", "source", "sourceRef", "status", "title", "updatedAt" FROM "Job";
DROP TABLE "Job";
ALTER TABLE "new_Job" RENAME TO "Job";
CREATE UNIQUE INDEX "Job_dedupeHash_key" ON "Job"("dedupeHash");
CREATE INDEX "Job_status_idx" ON "Job"("status");
CREATE INDEX "Job_createdAt_idx" ON "Job"("createdAt");
CREATE INDEX "Job_applyEmail_idx" ON "Job"("applyEmail");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
