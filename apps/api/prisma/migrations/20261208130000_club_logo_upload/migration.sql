-- CreateTable
CREATE TABLE "ClubLogo" (
    "clubId" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubLogo_pkey" PRIMARY KEY ("clubId")
);
