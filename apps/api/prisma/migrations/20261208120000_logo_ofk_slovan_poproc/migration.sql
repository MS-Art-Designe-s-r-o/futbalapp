-- Logo OFK Slovan Poproč (odznak 1946, rovnaké ako vo Futbalnete). Existujúce loga sa neprepisujú.

-- 1) ak klub s „Poproč“ v registri nie je, založí sa
INSERT INTO "Club" ("id", "name", "logoUrl", "sportnetDomain", "createdAt")
SELECT gen_random_uuid()::text, 'OFK Slovan Poproč',
       'https://api.sportnet.online/data/ppo/ofk-slovan-poproc.futbalnet.sk/logo', 'ofk-slovan-poproc.futbalnet.sk', now()
WHERE NOT EXISTS (SELECT 1 FROM "Club" WHERE "name" ILIKE '%Poproč%' OR "name" ILIKE '%Poproc%');

-- 2) kluby s „Poproč“ v názve (napr. „OFK Poproč“) bez loga dostanú logo
UPDATE "Club"
SET "logoUrl" = 'https://api.sportnet.online/data/ppo/ofk-slovan-poproc.futbalnet.sk/logo',
    "sportnetDomain" = COALESCE("sportnetDomain", 'ofk-slovan-poproc.futbalnet.sk')
WHERE "logoUrl" IS NULL AND ("name" ILIKE '%Poproč%' OR "name" ILIKE '%Poproc%');

-- 3) už vytvorené zápasy a turnaje s týmto súperom bez loga
UPDATE "Match"
SET "opponentLogo" = 'https://api.sportnet.online/data/ppo/ofk-slovan-poproc.futbalnet.sk/logo'
WHERE "opponentLogo" IS NULL AND ("opponent" ILIKE '%Poproč%' OR "opponent" ILIKE '%Poproc%');

UPDATE "TournamentParticipant"
SET "logoUrl" = 'https://api.sportnet.online/data/ppo/ofk-slovan-poproc.futbalnet.sk/logo'
WHERE "logoUrl" IS NULL AND ("clubName" ILIKE '%Poproč%' OR "clubName" ILIKE '%Poproc%');
