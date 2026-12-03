-- Per-user data: every profile, job and application belongs to one account.
-- Additive: existing rows are copied unchanged with userId = NULL; run scripts/claim-legacy-data.ts to assign them.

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
    "userId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Job_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Job" ("applyChannel", "applyEmail", "applyUrl", "companyId", "companyName", "createdAt", "dedupeHash", "experienceMax", "experienceMin", "id", "isJobPosting", "isSuspectedScam", "location", "locationCity", "locationMatchPassed", "locationMatchReason", "matchReason", "matchScore", "matchedSkillsJson", "missingSkillsJson", "overallScore", "rawImageUrl", "rawText", "requiredSkillsJson", "scamFlagsJson", "scamRiskScore", "scoreReasoning", "skillMatchScore", "skills", "source", "sourceName", "sourcePlatform", "sourceRef", "sourceSubType", "sourceType", "status", "tailoredEmailBody", "tailoredEmailSubject", "title", "updatedAt", "workMode") SELECT "applyChannel", "applyEmail", "applyUrl", "companyId", "companyName", "createdAt", "dedupeHash", "experienceMax", "experienceMin", "id", "isJobPosting", "isSuspectedScam", "location", "locationCity", "locationMatchPassed", "locationMatchReason", "matchReason", "matchScore", "matchedSkillsJson", "missingSkillsJson", "overallScore", "rawImageUrl", "rawText", "requiredSkillsJson", "scamFlagsJson", "scamRiskScore", "scoreReasoning", "skillMatchScore", "skills", "source", "sourceName", "sourcePlatform", "sourceRef", "sourceSubType", "sourceType", "status", "tailoredEmailBody", "tailoredEmailSubject", "title", "updatedAt", "workMode" FROM "Job";
DROP TABLE "Job";
ALTER TABLE "new_Job" RENAME TO "Job";
CREATE INDEX "Job_userId_status_idx" ON "Job"("userId", "status");
CREATE INDEX "Job_status_idx" ON "Job"("status");
CREATE INDEX "Job_createdAt_idx" ON "Job"("createdAt");
CREATE INDEX "Job_applyEmail_idx" ON "Job"("applyEmail");
CREATE UNIQUE INDEX "Job_userId_dedupeHash_key" ON "Job"("userId", "dedupeHash");
CREATE TABLE "new_Application" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jobId" INTEGER NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "error" TEXT,
    "sentAt" DATETIME,
    "userId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Application_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Application" ("body", "createdAt", "error", "id", "jobId", "sentAt", "status", "subject", "toEmail") SELECT "body", "createdAt", "error", "id", "jobId", "sentAt", "status", "subject", "toEmail" FROM "Application";
DROP TABLE "Application";
ALTER TABLE "new_Application" RENAME TO "Application";
CREATE INDEX "Application_userId_sentAt_idx" ON "Application"("userId", "sentAt");
CREATE INDEX "Application_toEmail_idx" ON "Application"("toEmail");
CREATE INDEX "Application_sentAt_idx" ON "Application"("sentAt");
CREATE TABLE "new_UserProfile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER,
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
    "cloudinaryUrl" TEXT,
    "cloudinaryPublicId" TEXT,
    "introVideoUrl" TEXT,
    "introVideoPublicId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_UserProfile" ("baseCity", "certificatesJson", "cloudinaryPublicId", "cloudinaryUrl", "confirmedSkillsJson", "createdAt", "experiencesJson", "extractedSkillsJson", "extractionStage", "extractionStatus", "id", "introSummary", "introVideoPublicId", "introVideoUrl", "locationStrictness", "milestonesJson", "minMatchScore", "openToAnywhereInPakistan", "openToRemote", "preferredCitiesJson", "primaryRole", "projectsJson", "resumeSummary", "skillMatchStrictness", "suggestedSkillsJson", "updatedAt", "yearsOfExperience") SELECT "baseCity", "certificatesJson", "cloudinaryPublicId", "cloudinaryUrl", "confirmedSkillsJson", "createdAt", "experiencesJson", "extractedSkillsJson", "extractionStage", "extractionStatus", "id", "introSummary", "introVideoPublicId", "introVideoUrl", "locationStrictness", "milestonesJson", "minMatchScore", "openToAnywhereInPakistan", "openToRemote", "preferredCitiesJson", "primaryRole", "projectsJson", "resumeSummary", "skillMatchStrictness", "suggestedSkillsJson", "updatedAt", "yearsOfExperience" FROM "UserProfile";
DROP TABLE "UserProfile";
ALTER TABLE "new_UserProfile" RENAME TO "UserProfile";
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

