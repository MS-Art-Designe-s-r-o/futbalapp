-- Straty a nálezy
CREATE TYPE "LostItemStatus" AS ENUM ('FOUND', 'CLAIMED', 'PICKED_UP');

CREATE TABLE "LostItem" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "foundPlace" TEXT,
    "storedWith" TEXT,
    "photoDataUrl" TEXT,
    "teamId" TEXT,
    "status" "LostItemStatus" NOT NULL DEFAULT 'FOUND',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pickedUpAt" TIMESTAMP(3),
    CONSTRAINT "LostItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LostItemClaim" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LostItemClaim_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LostItem_status_createdAt_idx" ON "LostItem"("status", "createdAt");
CREATE UNIQUE INDEX "LostItemClaim_itemId_userId_key" ON "LostItemClaim"("itemId", "userId");

ALTER TABLE "LostItem" ADD CONSTRAINT "LostItem_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LostItem" ADD CONSTRAINT "LostItem_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LostItemClaim" ADD CONSTRAINT "LostItemClaim_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "LostItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LostItemClaim" ADD CONSTRAINT "LostItemClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
