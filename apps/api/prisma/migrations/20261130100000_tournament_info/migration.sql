-- Turnaj: formát, doplňujúce informácie pre rodičov a odkaz
ALTER TABLE "Event" ADD COLUMN "tournamentFormat" TEXT,
ADD COLUMN "infoText" TEXT,
ADD COLUMN "infoUrl" TEXT;
