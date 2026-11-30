-- Halové hracie plochy (ak ešte neexistujú; názov plochy je jedinečný)
INSERT INTO "Pitch" ("id","name","surface","sortOrder")
SELECT 'p'||md5(v.name), v.name, v.surface, COALESCE((SELECT MAX("sortOrder") FROM "Pitch"),0) + v.ord
FROM (VALUES
  ('Telocvičňa Poľná veľká','VT',1),
  ('Telocvičňa Poľná malá','MT',2),
  ('Telocvičňa Charkovská veľká','VT',3),
  ('Telocvičňa Charkovská malá','MT',4),
  ('Tenisová hala KNV','MI',5)
) AS v(name, surface, ord)
ON CONFLICT ("name") DO NOTHING;
