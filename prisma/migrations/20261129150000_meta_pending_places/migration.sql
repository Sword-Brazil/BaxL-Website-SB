-- Lugares com Meta alterada que a data de edição das equipes não mostra (equipe apagada, CTP
-- trocado em equipes de outros dias): entram no próximo "Avisar jogadores".
ALTER TABLE "Settings" ADD COLUMN "metaPendingPlaces" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "Settings" SET "metaPendingPlaces" = ARRAY[]::TEXT[] WHERE "metaPendingPlaces" IS NULL;
ALTER TABLE "Settings" ALTER COLUMN "metaPendingPlaces" SET NOT NULL;
