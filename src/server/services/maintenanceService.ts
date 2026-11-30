import type { NextApiRequest, NextApiResponse } from "next";
import { maintenancePush, metaUpdatedPush } from "@/models/rules/pushMessages";
import type { MaintenanceInput } from "@/models/schemas/push";
import { prisma } from "@/server/db";
import { HttpError, isSchemaMismatch } from "@/server/http";
import { getSessionUser, hasRole } from "@/server/session";
import { sendPush } from "./pushService";

export interface MaintenanceState {
  on: boolean;
  message: string | null;
  until: string | null;
}

// Lido em toda rota da API: guarda por alguns segundos em cada instância do servidor.
const TTL_MS = 10_000;
let cache: { at: number; state: MaintenanceState } | null = null;

export async function getMaintenance(): Promise<MaintenanceState> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.state;
  // Banco ainda sem as colunas da manutenção (migração pendente): conta como desligada, senão toda
  // rota cairia em "manutenção", login inclusive.
  const s = await prisma.settings
    .findUnique({ where: { id: 1 }, select: { maintenance: true, maintenanceMessage: true, maintenanceUntil: true } })
    .catch((e) => {
      if (isSchemaMismatch(e)) return null;
      throw e;
    });
  const state = { on: !!s?.maintenance, message: s?.maintenanceMessage ?? null, until: s?.maintenanceUntil?.toISOString() ?? null };
  cache = { at: Date.now(), state };
  return state;
}

/** Liga/desliga a manutenção e avisa os aparelhos que querem esse aviso. */
export async function setMaintenance(input: MaintenanceInput): Promise<MaintenanceState> {
  const before = await getMaintenance();
  const until = input.on && input.until ? new Date(input.until) : null;
  const message = input.on ? input.message || null : null;
  await prisma.settings.update({ where: { id: 1 }, data: { maintenance: input.on, maintenanceMessage: message, maintenanceUntil: until } });
  cache = null;
  // A manutenção vale mesmo se o envio falhar: o aviso é um extra.
  if (before.on !== input.on) await sendPush("maintenance", (l) => maintenancePush(input.on, message, until, l)).catch((e) => console.error("push", e));
  return getMaintenance();
}

/** Rotas que funcionam mesmo em manutenção: login, admin, o próprio aviso e o agendador. */
const OPEN = ["/api/auth/", "/api/admin/", "/api/cron/", "/api/maintenance", "/api/push/public-key"];

/** Em manutenção, só admin usa a API (os outros veem a tela de manutenção). */
export async function assertNotInMaintenance(req: NextApiRequest, res: NextApiResponse) {
  const path = (req.url ?? "").split("?")[0];
  if (OPEN.some((p) => path.startsWith(p))) return;
  const state = await getMaintenance();
  if (!state.on) return;
  if (hasRole(await getSessionUser(req, res), "ADMIN")) return;
  res.setHeader("Retry-After", "30");
  throw new HttpError(503, "MAINTENANCE", state.message ?? "O site está em manutenção. Volte em alguns minutos.");
}

/** Lugares (BAX 5, BAL 12, BAI, BAL_FREE) com equipe Meta alterada desde o último aviso, na ordem do ciclo. */
export async function pendingMetaChanges(): Promise<string[]> {
  const s = await prisma.settings.findUnique({ where: { id: 1 }, select: { metaNotifiedAt: true } });
  const teams = await prisma.metaTeam.findMany({
    where: s?.metaNotifiedAt ? { updatedAt: { gt: s.metaNotifiedAt } } : {},
    select: { scope: true, battleDay: { select: { mode: true, number: true } } },
  });
  const places = new Map<string, number>();
  for (const t of teams) {
    if (t.battleDay) places.set(`${t.battleDay.mode} ${t.battleDay.number}`, t.battleDay.number * 2 + (t.battleDay.mode === "BAL" ? 1 : 0));
    else places.set(t.scope === "BAI" ? "BAI" : "BAL_FREE", t.scope === "BAI" ? 100 : 101);
  }
  return [...places].sort((a, b) => a[1] - b[1]).map(([p]) => p);
}

/** "Avisar jogadores": manda o que mudou nas Metas e zera a lista. Devolve os lugares avisados. */
export async function notifyMetaChanges(now = new Date()): Promise<{ places: string[]; sent: number }> {
  const places = await pendingMetaChanges();
  if (!places.length) throw new HttpError(400, "VALIDATION_ERROR", "Nenhuma Meta mudou desde o último aviso");
  const sent = await sendPush("meta", (l) => metaUpdatedPush(places, l)).catch((e) => {
    console.error("push", e);
    return 0;
  });
  await prisma.settings.update({ where: { id: 1 }, data: { metaNotifiedAt: now } });
  return { places, sent };
}
