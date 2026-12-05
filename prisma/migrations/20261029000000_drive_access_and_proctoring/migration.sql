-- Add access-key gated recruitment drives and application proctoring metadata.
CREATE TYPE "RecruitmentDriveStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED');

CREATE TABLE "RecruitmentDrive" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdById" TEXT,
    "title" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "status" "RecruitmentDriveStatus" NOT NULL DEFAULT 'DRAFT',
    "accessKeyHash" TEXT NOT NULL,
    "opensAt" TIMESTAMP(3),
    "closesAt" TIMESTAMP(3),
    "codingQuestionSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "behavioralQuestions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecruitmentDrive_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DriveApplication" (
    "id" TEXT NOT NULL,
    "driveId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "behavioralAnswers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cameraCheckPassed" BOOLEAN NOT NULL DEFAULT false,
    "proctoringEvents" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DriveApplication_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "CodingRoom" ADD COLUMN "challengeSlug" TEXT;

CREATE INDEX "RecruitmentDrive_companyId_status_idx" ON "RecruitmentDrive"("companyId", "status");
CREATE INDEX "RecruitmentDrive_status_opensAt_closesAt_idx" ON "RecruitmentDrive"("status", "opensAt", "closesAt");
CREATE UNIQUE INDEX "DriveApplication_driveId_candidateId_key" ON "DriveApplication"("driveId", "candidateId");
CREATE INDEX "DriveApplication_driveId_status_idx" ON "DriveApplication"("driveId", "status");
CREATE INDEX "DriveApplication_candidateId_createdAt_idx" ON "DriveApplication"("candidateId", "createdAt");

ALTER TABLE "RecruitmentDrive" ADD CONSTRAINT "RecruitmentDrive_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RecruitmentDrive" ADD CONSTRAINT "RecruitmentDrive_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DriveApplication" ADD CONSTRAINT "DriveApplication_driveId_fkey" FOREIGN KEY ("driveId") REFERENCES "RecruitmentDrive"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DriveApplication" ADD CONSTRAINT "DriveApplication_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
