import { maintenancePush, metaUpdatedPush } from "@/models/rules/pushMessages";
import type { MaintenanceInput } from "@/models/schemas/push";
import { prisma } from "@/server/db";
import { HttpError } from "@/server/http";
import { placeOf, placeOrder } from "./metaChanges";
import { sendPush } from "./pushService";
import { clearMaintenanceCache, getMaintenance, type MaintenanceState } from "./maintenanceState";

// O estado e a trava das rotas ficam em maintenanceState (leve, usado em toda requisição).
export { assertNotInMaintenance, getMaintenance, type MaintenanceState } from "./maintenanceState";

/** Liga/desliga a manutenção e avisa os aparelhos que querem esse aviso. */
export async function setMaintenance(input: MaintenanceInput): Promise<MaintenanceState> {
  // Lê do banco: o estado guardado pode ser de outra instância e estar velho (aviso duplicado ou perdido).
  clearMaintenanceCache();
  const before = await getMaintenance();
  const until = input.on && input.until ? new Date(input.until) : null;
  const message = input.on ? input.message || null : null;
  await prisma.settings.update({ where: { id: 1 }, data: { maintenance: input.on, maintenanceMessage: message, maintenanceUntil: until } });
  clearMaintenanceCache();
  // A manutenção vale mesmo se o envio falhar: o aviso é um extra.
  if (before.on !== input.on) await sendPush("maintenance", (l) => maintenancePush(input.on, message, until, l)).catch((e) => console.error("push", e));
  return getMaintenance();
}

/** Lugares (BAX 5, BAL 12, BAI, BAL_FREE) com equipe Meta alterada desde o último aviso, na ordem do ciclo. */
export async function pendingMetaChanges(): Promise<string[]> {
  const s = await prisma.settings.findUnique({ where: { id: 1 }, select: { metaNotifiedAt: true, metaPendingPlaces: true } });
  // Equipes criadas/editadas depois do último aviso, mais as anotadas à parte (apagadas, CTP trocado).
  const teams = await prisma.metaTeam.findMany({
    where: s?.metaNotifiedAt ? { updatedAt: { gt: s.metaNotifiedAt } } : {},
    select: { scope: true, battleDay: { select: { mode: true, number: true } } },
  });
  const places = new Set([...teams.map(placeOf), ...(s?.metaPendingPlaces ?? [])]);
  return [...places].sort((a, b) => placeOrder(a) - placeOrder(b));
}

/** "Avisar jogadores": manda o que mudou nas Metas e zera a lista. Devolve os lugares avisados. */
export async function notifyMetaChanges(now = new Date()): Promise<{ places: string[]; sent: number }> {
  const places = await pendingMetaChanges();
  if (!places.length) throw new HttpError(400, "VALIDATION_ERROR", "Nenhuma Meta mudou desde o último aviso");
  const sent = await sendPush("meta", (l) => metaUpdatedPush(places, l)).catch((e) => {
    console.error("push", e);
    return 0;
  });
  await prisma.settings.update({ where: { id: 1 }, data: { metaNotifiedAt: now, metaPendingPlaces: [] } });
  return { places, sent };
}
