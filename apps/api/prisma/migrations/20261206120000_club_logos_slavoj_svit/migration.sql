-- Loga FK Slavoj Trebišov a FK Svit (súbory sú na webe v /logos/clubs); existujúce loga sa neprepisujú

-- 1) kluby, ktoré v registri ešte nie sú, sa založia (id ako text, kým Prisma generuje cuid na strane aplikácie)
INSERT INTO "Club" ("id", "name", "logoUrl", "createdAt")
SELECT gen_random_uuid()::text, 'FK Slavoj Trebišov', 'https://fkknv.sk/logos/clubs/fk-slavoj-trebisov.png', now()
WHERE NOT EXISTS (SELECT 1 FROM "Club" WHERE "name" ILIKE '%Slavoj%Trebi%');

INSERT INTO "Club" ("id", "name", "logoUrl", "createdAt")
SELECT gen_random_uuid()::text, 'FK Svit', 'https://fkknv.sk/logos/clubs/fk-svit.png', now()
WHERE NOT EXISTS (SELECT 1 FROM "Club" WHERE "name" ~* '\msvit\M');

-- 2) existujúce kluby bez loga
UPDATE "Club" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/fk-slavoj-trebisov.png'
WHERE "logoUrl" IS NULL AND "name" ILIKE '%Slavoj%Trebi%';

UPDATE "Club" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/fk-svit.png'
WHERE "logoUrl" IS NULL AND "name" ~* '\msvit\M';

-- 3) zápasy a turnaje, ktoré majú tieto kluby v inom zápise mena (napr. „Slavoj Trebišov“), dostanú logo priamo podľa mena
UPDATE "Match" SET "opponentLogo" = 'https://fkknv.sk/logos/clubs/fk-slavoj-trebisov.png'
WHERE "opponentLogo" IS NULL AND "opponent" ILIKE '%Slavoj%Trebi%';
UPDATE "Match" SET "opponentLogo" = 'https://fkknv.sk/logos/clubs/fk-svit.png'
WHERE "opponentLogo" IS NULL AND "opponent" ~* '\msvit\M';
UPDATE "TournamentParticipant" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/fk-slavoj-trebisov.png'
WHERE "logoUrl" IS NULL AND "clubName" ILIKE '%Slavoj%Trebi%';
UPDATE "TournamentParticipant" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/fk-svit.png'
WHERE "logoUrl" IS NULL AND "clubName" ~* '\msvit\M';

-- 4) kópie loga v turnajoch a zápasoch sa doplnia z registra klubov pre všetky kluby s logom (ako pri predchádzajúcej migrácii)
UPDATE "TournamentParticipant" tp
SET "logoUrl" = c."logoUrl"
FROM "Club" c
WHERE tp."logoUrl" IS NULL AND c."logoUrl" IS NOT NULL AND lower(tp."clubName") = lower(c."name");

UPDATE "Match" m
SET "opponentLogo" = c."logoUrl"
FROM "Club" c
WHERE m."opponentLogo" IS NULL AND c."logoUrl" IS NOT NULL AND lower(m."opponent") = lower(c."name");
