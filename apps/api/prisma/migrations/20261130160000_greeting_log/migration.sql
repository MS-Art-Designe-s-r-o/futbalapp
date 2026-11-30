-- Evidencia odoslaných gratulácií (meniny / narodeniny)
CREATE TABLE "GreetingLog" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GreetingLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GreetingLog_memberId_kind_year_key" ON "GreetingLog"("memberId", "kind", "year");
