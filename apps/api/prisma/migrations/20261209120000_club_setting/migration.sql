-- CreateTable
CREATE TABLE "ClubSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubSetting_pkey" PRIMARY KEY ("key")
);
