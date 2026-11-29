-- DropIndex
DROP INDEX IF EXISTS "universityStaff_email_key";

-- AlterTable
ALTER TABLE "universityStaff" ALTER COLUMN "email" DROP NOT NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "universityStaff_citations_idx" ON "universityStaff"("citations");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "universityStaff_researchInterests_idx" ON "universityStaff" USING GIN ("researchInterests");
