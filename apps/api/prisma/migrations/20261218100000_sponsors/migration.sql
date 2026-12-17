-- Sponzori
CREATE TYPE "SponsorKind" AS ENUM ('PARTNER', 'PROJECT');

CREATE TABLE "Sponsor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "SponsorKind" NOT NULL DEFAULT 'PARTNER',
    "description" TEXT,
    "url" TEXT,
    "logoDataUrl" TEXT NOT NULL,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Sponsor_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Sponsor_published_sortOrder_idx" ON "Sponsor"("published", "sortOrder");
