-- Tipos de CTP cadastráveis pelo admin (um CTP novo no jogo não depende mais do código).
CREATE TABLE "CtpType" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "colorNormal" TEXT NOT NULL,
    "colorMighty" TEXT NOT NULL,
    "colorBrilliant" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CtpType_pkey" PRIMARY KEY ("code")
);

-- Os 6 tipos do lançamento, com as cores que já eram usadas (src/models/domain/ctpColors.ts).
INSERT INTO "CtpType" ("code", "name", "nameEn", "colorNormal", "colorMighty", "colorBrilliant", "position") VALUES
  ('RAGE', 'Fúria', 'Rage', '#CC99FF', '#9966FF', '#6600CC', 1),
  ('LIBERATION', 'Liberação', 'Liberation', '#FFFF99', '#FFFF00', '#CC9900', 2),
  ('INSIGHT', 'Percepção', 'Insight', '#FF99FF', '#FF00FF', '#CC0099', 3),
  ('COMPETITION', 'Competição', 'Competition', '#3399FF', '#0066FF', '#0000FF', 4),
  ('JUDGEMENT', 'Julgamento', 'Judgement', '#FFB37A', '#FF7A1A', '#CC4400', 5),
  ('ASCENT', 'Salto', 'Ascent', '#8EE6AE', '#1FBF5F', '#007A3D', 6);
