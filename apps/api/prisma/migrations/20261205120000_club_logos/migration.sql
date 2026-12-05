-- Loga klubov bez loga (súbory sú na webe v /logos/clubs); existujúce loga sa neprepisujú
UPDATE "Club" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/kac-kosice.png'
WHERE "logoUrl" IS NULL AND ("name" ILIKE 'KAC %Košice%' OR "name" ILIKE 'KAC Jednota%');

UPDATE "Club" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/fc-lokomotiva-kosice.png'
WHERE "logoUrl" IS NULL AND "name" ILIKE '%Lokomot%va%Košice%';

UPDATE "Club" SET "logoUrl" = 'https://fkknv.sk/logos/clubs/fk-galaktik-kosice.png'
WHERE "logoUrl" IS NULL AND "name" ILIKE '%Galaktik%';

-- Kópie loga v turnajoch a zápasoch (denormalizované pri pridaní) sa doplnia z registra klubov pre všetky kluby s logom
UPDATE "TournamentParticipant" tp
SET "logoUrl" = c."logoUrl"
FROM "Club" c
WHERE tp."logoUrl" IS NULL AND c."logoUrl" IS NOT NULL AND lower(tp."clubName") = lower(c."name");

UPDATE "Match" m
SET "opponentLogo" = c."logoUrl"
FROM "Club" c
WHERE m."opponentLogo" IS NULL AND c."logoUrl" IS NOT NULL AND lower(m."opponent") = lower(c."name");
