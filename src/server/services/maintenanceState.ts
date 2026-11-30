import type { NextApiRequest, NextApiResponse } from "next";
import { prisma } from "@/server/db";
import { HttpError, isSchemaMismatch } from "@/server/http";
import { getSessionUser, hasRole } from "@/server/session";

// Separado do maintenanceService (que envia push): toda rota da API passa por aqui, então este
// módulo fica leve, sem carregar o web-push em cada requisição.

export interface MaintenanceState {
  on: boolean;
  message: string | null;
  until: string | null;
}

// Lido em toda rota da API: guarda por alguns segundos em cada instância do servidor.
const TTL_MS = 10_000;
let cache: { at: number; state: MaintenanceState } | null = null;

/** Esquece o estado guardado: a próxima leitura vai ao banco. */
export const clearMaintenanceCache = () => {
  cache = null;
};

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
