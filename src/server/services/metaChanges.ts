import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";

type Db = Prisma.TransactionClient | typeof prisma;
type Place = { scope: string; battleDay: { mode: string; number: number } | null };

/** Lugar de uma equipe Meta no aviso: "BAX 5", "BAL 12", "BAI" ou "BAL_FREE". */
export const placeOf = (t: Place) => (t.battleDay ? `${t.battleDay.mode} ${t.battleDay.number}` : t.scope === "BAI" ? "BAI" : "BAL_FREE");

/** Ordem do ciclo: dia a dia (BAX antes de BAL), depois BAI e BAL livre. */
export function placeOrder(place: string): number {
  const m = /^(BAX|BAL) (\d+)$/.exec(place);
  if (m) return Number(m[2]) * 2 + (m[1] === "BAL" ? 1 : 0);
  return place === "BAI" ? 100 : 101;
}

/**
 * Anota lugares com Meta alterada que a data de edição das equipes não mostra: equipe apagada e
 * CTP trocado em equipes de outros dias (CTP 1/2 do personagem, CTP excluído).
 */
export async function markMetaChanged(db: Db, places: string[]) {
  if (!places.length) return;
  const s = await db.settings.findUnique({ where: { id: 1 }, select: { metaPendingPlaces: true } });
  if (!s) return;
  const merged = [...new Set([...s.metaPendingPlaces, ...places])];
  if (merged.length !== s.metaPendingPlaces.length) await db.settings.update({ where: { id: 1 }, data: { metaPendingPlaces: merged } });
}

/** Lugares das equipes que têm algum membro que casa com o filtro (para markMetaChanged). */
export async function placesOfMembers(db: Db, where: Prisma.MetaTeamMemberWhereInput): Promise<string[]> {
  const rows = await db.metaTeamMember.findMany({
    where,
    select: { metaTeam: { select: { scope: true, battleDay: { select: { mode: true, number: true } } } } },
  });
  return [...new Set(rows.map((r) => placeOf(r.metaTeam)))];
}
