-- AlterTable (strictly additive, nullable CV metadata columns; PDF/DOCX binary lives in private Supabase Storage)
ALTER TABLE "profiles"
ADD COLUMN IF NOT EXISTS "cvStoragePath" TEXT,
ADD COLUMN IF NOT EXISTS "cvFileName" TEXT,
ADD COLUMN IF NOT EXISTS "cvMimeType" TEXT,
ADD COLUMN IF NOT EXISTS "cvUpdatedAt" TIMESTAMP(3);
