-- AlterTable (strictly additive, nullable columns for two-step register parity & extensibility)
ALTER TABLE "profiles"
ADD COLUMN IF NOT EXISTS "accountType" TEXT,
ADD COLUMN IF NOT EXISTS "universityEmail" TEXT,
ADD COLUMN IF NOT EXISTS "graduationProject" JSONB,
ADD COLUMN IF NOT EXISTS "postgraduateResearch" JSONB,
ADD COLUMN IF NOT EXISTS "itiTraining" JSONB,
ADD COLUMN IF NOT EXISTS "ntiTraining" JSONB,
ADD COLUMN IF NOT EXISTS "internships" JSONB,
ADD COLUMN IF NOT EXISTS "courses" JSONB,
ADD COLUMN IF NOT EXISTS "personalProjects" JSONB,
ADD COLUMN IF NOT EXISTS "extraData" JSONB;
