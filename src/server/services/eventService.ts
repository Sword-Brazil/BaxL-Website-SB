import { eventReminderPush, type ReminderLead } from "@/models/rules/pushMessages";
import type { MegaEventInput } from "@/models/schemas/push";
import { prisma } from "@/server/db";
import { HttpError } from "@/server/http";
import { sendPush } from "./pushService";

/** Lembrete atrasado mais do que isso (o agendador ficou parado) não sai mais. */
const STALE_MS = 60 * 60 * 1000;

export interface MegaEvent {
  id: string;
  name: string;
  nameEn: string | null;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  /** Antecedências que o usuário escolheu (só na lista do jogador). */
  myLeads?: number[];
}

type Row = { id: string; name: string; nameEn: string | null; description: string | null; startsAt: Date; endsAt: Date | null };
const toEvent = (e: Row): MegaEvent => ({
  id: e.id,
  name: e.name,
  nameEn: e.nameEn,
  description: e.description,
  startsAt: e.startsAt.toISOString(),
  endsAt: e.endsAt?.toISOString() ?? null,
});

/** Eventos que ainda não acabaram (os sem fim somem 1 dia depois do início), com os lembretes do usuário. */
export async function listEvents(userId: string, now = new Date()): Promise<MegaEvent[]> {
  const rows = await prisma.megaEvent.findMany({
    where: { OR: [{ endsAt: { gte: now } }, { endsAt: null, startsAt: { gte: new Date(now.getTime() - 24 * 3600 * 1000) } }] },
    include: { reminders: { where: { userId }, select: { leadMinutes: true } } },
    orderBy: { startsAt: "asc" },
  });
  return rows.map((r) => ({ ...toEvent(r), myLeads: r.reminders.map((x) => x.leadMinutes).sort((a, b) => a - b) }));
}

/** Todos os eventos, para o admin (os passados também, mais recentes primeiro). */
export async function listAllEvents(): Promise<MegaEvent[]> {
  return (await prisma.megaEvent.findMany({ orderBy: { startsAt: "desc" }, take: 100 })).map(toEvent);
}

export async function saveEvent(input: MegaEventInput, id?: string): Promise<MegaEvent> {
  const data = {
    name: input.name,
    nameEn: input.nameEn || null,
    description: input.description || null,
    startsAt: new Date(input.startsAt),
    endsAt: input.endsAt ? new Date(input.endsAt) : null,
  };
  if (!id) return toEvent(await prisma.megaEvent.create({ data }));
  const current = await prisma.megaEvent.findUnique({ where: { id } });
  if (!current) throw new HttpError(404, "NOT_FOUND", "Evento não encontrado");
  return toEvent(
    await prisma.$transaction(async (tx) => {
      // Mudou o horário: os lembretes valem para o novo horário (inclusive os já enviados).
      if (current.startsAt.getTime() !== data.startsAt.getTime()) {
        await tx.eventReminder.updateMany({ where: { eventId: id }, data: { sentAt: null } });
      }
      return tx.megaEvent.update({ where: { id }, data });
    }),
  );
}

export async function deleteEvent(id: string) {
  const { count } = await prisma.megaEvent.deleteMany({ where: { id } });
  if (!count) throw new HttpError(404, "NOT_FOUND", "Evento não encontrado");
}

/** Troca as antecedências do lembrete do usuário para o evento (vazio tira o lembrete). */
export async function setReminders(userId: string, eventId: string, leads: number[]) {
  if (!(await prisma.megaEvent.findUnique({ where: { id: eventId } }))) throw new HttpError(404, "NOT_FOUND", "Evento não encontrado");
  await prisma.$transaction([
    prisma.eventReminder.deleteMany({ where: { userId, eventId, leadMinutes: { notIn: leads } } }),
    ...leads.map((leadMinutes) =>
      prisma.eventReminder.upsert({
        where: { userId_eventId_leadMinutes: { userId, eventId, leadMinutes } },
        create: { userId, eventId, leadMinutes },
        update: {},
      }),
    ),
  ]);
  return [...leads].sort((a, b) => a - b);
}

/**
 * Envia os lembretes que venceram (chamado pelo agendador a cada 5 min). Cada um sai uma vez; o
 * que atrasou mais de 1 h é marcado sem enviar. Devolve quantos lembretes saíram.
 */
export async function sendDueReminders(now = new Date()): Promise<number> {
  const due = await prisma.eventReminder.findMany({
    where: { sentAt: null, event: { startsAt: { lte: new Date(now.getTime() + 1440 * 60 * 1000) } } },
    include: { event: true },
  });
  // Um envio por evento e antecedência (todos os jogadores de uma vez), em vez de um por lembrete:
  // com muitos lembretes no mesmo horário, a rota termina dentro do tempo do agendador.
  const groups = new Map<string, typeof due>();
  for (const r of due) {
    if (r.event.startsAt.getTime() - r.leadMinutes * 60 * 1000 > now.getTime()) continue;
    const key = `${r.eventId}|${r.leadMinutes}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const counts = await Promise.all(
    [...groups.values()].map(async (group) => {
      const { event, leadMinutes } = group[0];
      // Marca antes de enviar: duas execuções seguidas não mandam o mesmo lembrete duas vezes
      // (só sai para quem esta execução marcou).
      const claimed = await prisma.eventReminder.updateManyAndReturn({
        where: { id: { in: group.map((r) => r.id) }, sentAt: null },
        data: { sentAt: now },
        select: { userId: true },
      });
      const at = event.startsAt.getTime() - leadMinutes * 60 * 1000;
      if (!claimed.length || now.getTime() - at > STALE_MS) return 0;
      const userIds = claimed.map((c) => c.userId);
      await sendPush("events", (l) => eventReminderPush(event, leadMinutes as ReminderLead, l), userIds).catch((e) => console.error("push", e));
      return claimed.length;
    }),
  );
  return counts.reduce((a, b) => a + b, 0);
}
