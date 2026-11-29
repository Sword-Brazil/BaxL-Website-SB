-- Modo manutenção pelo admin, último aviso de Metas e a senha do agendador de lembretes.
ALTER TABLE "Settings" ADD COLUMN "maintenance" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Settings" ADD COLUMN "maintenanceMessage" TEXT;
ALTER TABLE "Settings" ADD COLUMN "maintenanceUntil" TIMESTAMP(3);
ALTER TABLE "Settings" ADD COLUMN "metaNotifiedAt" TIMESTAMP(3);
-- O primeiro "Avisar jogadores" lista só o que mudar daqui em diante.
UPDATE "Settings" SET "metaNotifiedAt" = CURRENT_TIMESTAMP;
ALTER TABLE "Settings" ADD COLUMN "cronToken" TEXT NOT NULL DEFAULT gen_random_uuid()::text;

-- Aparelhos que aceitaram notificações (Web Push).
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'pt-BR',
    "wantsEvents" BOOLEAN NOT NULL DEFAULT true,
    "wantsMeta" BOOLEAN NOT NULL DEFAULT true,
    "wantsMaintenance" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mega eventos do jogo e os lembretes de cada jogador.
CREATE TABLE "MegaEvent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT,
    "description" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MegaEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MegaEvent_startsAt_idx" ON "MegaEvent"("startsAt");

CREATE TABLE "EventReminder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "leadMinutes" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventReminder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventReminder_userId_eventId_leadMinutes_key" ON "EventReminder"("userId", "eventId", "leadMinutes");
CREATE INDEX "EventReminder_sentAt_idx" ON "EventReminder"("sentAt");
ALTER TABLE "EventReminder" ADD CONSTRAINT "EventReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventReminder" ADD CONSTRAINT "EventReminder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "MegaEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
