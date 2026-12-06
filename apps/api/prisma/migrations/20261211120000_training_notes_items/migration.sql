-- Tréning: čo si priniesť (halové tenisky, švihadlo, lopta) a veľkosť lopty
ALTER TABLE "Event"
  ADD COLUMN "bringItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "ballSize" INTEGER;
