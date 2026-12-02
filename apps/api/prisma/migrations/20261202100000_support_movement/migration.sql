-- Hráč projektu Podpor pohyb (mimo dochádzky skupiny)
ALTER TABLE "Member" ADD COLUMN "supportMovement" BOOLEAN NOT NULL DEFAULT false;
