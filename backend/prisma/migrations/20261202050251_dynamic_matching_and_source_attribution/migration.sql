-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Job" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "source" TEXT NOT NULL,
    "sourceRef" TEXT,
    "sourcePlatform" TEXT NOT NULL DEFAULT 'WHATSAPP',
    "sourceSubType" TEXT,
    "sourceName" TEXT,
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
    "isJobPosting" BOOLEAN NOT NULL DEFAULT true,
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
INSERT INTO "new_Job" ("applyChannel", "applyEmail", "applyUrl", "companyId", "companyName", "createdAt", "dedupeHash", "experienceMax", "experienceMin", "id", "isJobPosting", "isSuspectedScam", "location", "locationCity", "locationMatchPassed", "locationMatchReason", "matchReason", "matchScore", "matchedSkillsJson", "missingSkillsJson", "overallScore", "rawImageUrl", "rawText", "requiredSkillsJson", "scamFlagsJson", "scamRiskScore", "scoreReasoning", "skillMatchScore", "skills", "source", "sourceRef", "sourceType", "status", "tailoredEmailBody", "tailoredEmailSubject", "title", "updatedAt", "workMode") SELECT "applyChannel", "applyEmail", "applyUrl", "companyId", "companyName", "createdAt", "dedupeHash", "experienceMax", "experienceMin", "id", "isJobPosting", "isSuspectedScam", "location", "locationCity", "locationMatchPassed", "locationMatchReason", "matchReason", "matchScore", "matchedSkillsJson", "missingSkillsJson", "overallScore", "rawImageUrl", "rawText", "requiredSkillsJson", "scamFlagsJson", "scamRiskScore", "scoreReasoning", "skillMatchScore", "skills", "source", "sourceRef", "sourceType", "status", "tailoredEmailBody", "tailoredEmailSubject", "title", "updatedAt", "workMode" FROM "Job";
DROP TABLE "Job";
ALTER TABLE "new_Job" RENAME TO "Job";
CREATE UNIQUE INDEX "Job_dedupeHash_key" ON "Job"("dedupeHash");
CREATE INDEX "Job_status_idx" ON "Job"("status");
CREATE INDEX "Job_createdAt_idx" ON "Job"("createdAt");
CREATE INDEX "Job_applyEmail_idx" ON "Job"("applyEmail");
CREATE TABLE "new_UserProfile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "extractionStatus" TEXT NOT NULL DEFAULT 'READY',
    "extractionStage" TEXT,
    "extractedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "confirmedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "suggestedSkillsJson" TEXT NOT NULL DEFAULT '[]',
    "yearsOfExperience" REAL,
    "primaryRole" TEXT,
    "resumeSummary" TEXT,
    "introSummary" TEXT,
    "experiencesJson" TEXT NOT NULL DEFAULT '[]',
    "projectsJson" TEXT NOT NULL DEFAULT '[]',
    "certificatesJson" TEXT NOT NULL DEFAULT '[]',
    "milestonesJson" TEXT NOT NULL DEFAULT '[]',
    "baseCity" TEXT NOT NULL DEFAULT 'Lahore',
    "preferredCitiesJson" TEXT NOT NULL DEFAULT '["Lahore"]',
    "openToAnywhereInPakistan" BOOLEAN NOT NULL DEFAULT false,
    "openToRemote" BOOLEAN NOT NULL DEFAULT true,
    "minMatchScore" INTEGER NOT NULL DEFAULT 60,
    "skillMatchStrictness" TEXT NOT NULL DEFAULT 'BALANCED',
    "locationStrictness" TEXT NOT NULL DEFAULT 'STRICT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_UserProfile" ("baseCity", "certificatesJson", "confirmedSkillsJson", "createdAt", "experiencesJson", "extractedSkillsJson", "extractionStage", "extractionStatus", "id", "introSummary", "milestonesJson", "openToAnywhereInPakistan", "openToRemote", "preferredCitiesJson", "primaryRole", "projectsJson", "resumeSummary", "suggestedSkillsJson", "updatedAt", "yearsOfExperience") SELECT "baseCity", "certificatesJson", "confirmedSkillsJson", "createdAt", "experiencesJson", "extractedSkillsJson", "extractionStage", "extractionStatus", "id", "introSummary", "milestonesJson", "openToAnywhereInPakistan", "openToRemote", "preferredCitiesJson", "primaryRole", "projectsJson", "resumeSummary", "suggestedSkillsJson", "updatedAt", "yearsOfExperience" FROM "UserProfile";
DROP TABLE "UserProfile";
ALTER TABLE "new_UserProfile" RENAME TO "UserProfile";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
