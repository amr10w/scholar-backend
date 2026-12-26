-- DropTable
DROP TABLE "team_members";

-- DropEnum
DROP TYPE "TeamCategory";

-- CreateEnum
CREATE TYPE "SubTeam" AS ENUM ('Product & Operations', 'Software Engineering', 'Data & Analytics', 'Quality Assurance');

-- CreateTable
CREATE TABLE "team_members" (
    "id" SERIAL NOT NULL,
    "full_name" TEXT NOT NULL,
    "university" TEXT,
    "faculty" TEXT,
    "department" TEXT,
    "graduation_year" INTEGER,
    "sub_team" "SubTeam" NOT NULL,
    "role" TEXT,
    "linkedin_url" TEXT,
    "github_url" TEXT,
    "scholar_url" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "team_members_sub_team_idx" ON "team_members"("sub_team");

-- CreateIndex
CREATE INDEX "team_members_full_name_idx" ON "team_members"("full_name");
