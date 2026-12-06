-- Mládežnícke previerky: beh 8 m, beh 16 m, plank, kliky za 20 s, sila chrbta
ALTER TABLE "FitnessTest"
  ADD COLUMN "run8m" DOUBLE PRECISION,
  ADD COLUMN "run16m" DOUBLE PRECISION,
  ADD COLUMN "plank" DOUBLE PRECISION,
  ADD COLUMN "pushUps20s" INTEGER,
  ADD COLUMN "backStrength" DOUBLE PRECISION;
