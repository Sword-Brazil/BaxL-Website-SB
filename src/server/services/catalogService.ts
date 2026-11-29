import { CTP_QUALITIES, type AttackType, type BossEffect, type CtpQuality, type Gender, type Side, type Species } from "@/models/domain/enums";
import type { Agent, Catalog, Ctp, CtpTypeInfo } from "@/models/domain/types";
import { modeOfTeam, sortModes } from "@/models/rules/scoringModes";
import { catalogRepository } from "@/server/repositories/catalogRepository";

/**
 * Catálogo completo, incluindo agentes e uniformes inativos (`active: false`):
 * seleções antigas precisam de nome/imagem para exibir "indisponível".
 * Telas de escolha filtram `active: true`.
 */
export async function getCatalog(): Promise<Catalog> {
  const [agents, ctps, dealers, typeRows] = await Promise.all([
    catalogRepository.listAgents(),
    catalogRepository.listCtps(),
    catalogRepository.listDamageDealers(),
    catalogRepository.listCtpTypes(),
  ]);
  const ctpTypes = typeRows.map(
    (t): CtpTypeInfo => ({
      code: t.code,
      name: t.name,
      nameEn: t.nameEn,
      colors: { NORMAL: t.colorNormal, MIGHTY: t.colorMighty, BRILLIANT: t.colorBrilliant },
      position: t.position,
      active: t.active,
    }),
  );
  const typeOf = new Map(ctpTypes.map((t) => [t.code, t]));
  const typeOrder = (code: string) => (typeOf.has(code) ? ctpTypes.indexOf(typeOf.get(code)!) : ctpTypes.length);
  // Modos em que cada personagem é Causador de Dano nas equipes Meta.
  const detected = new Map<string, Set<string>>();
  for (const d of dealers) {
    const mode = modeOfTeam(d.metaTeam.scope, d.metaTeam.battleDay?.mode);
    if (mode) detected.set(d.uniform.agentId, (detected.get(d.uniform.agentId) ?? new Set()).add(mode));
  }
  return {
    agents: agents.map((a): Agent => {
      const fallback =
        a.uniforms.find((u) => u.slug === "padrao" && u.imagePath)?.imagePath ??
        a.uniforms.find((u) => u.imagePath)?.imagePath ??
        "";
      return {
        id: a.id,
        slug: a.slug,
        name: a.name,
        nameEn: a.nameEn,
        active: a.active,
        metaCtp1Id: a.metaCtp1Id,
        metaCtp2Id: a.metaCtp2Id,
        scoringAuto: a.scoringAuto,
        scoringModes: sortModes(a.scoringModes),
        detectedScoringModes: sortModes(detected.get(a.id) ?? []),
        uniforms: a.uniforms.map((u) => ({
          id: u.id,
          agentId: u.agentId,
          slug: u.slug,
          name: u.name,
          nameEn: u.nameEn,
          imagePath: u.imagePath,
          portrait: u.imagePath || fallback,
          active: u.active && a.active,
          gender: u.gender as Gender,
          side: u.side as Side,
          species: u.species as Species,
          attackType: u.attackType as AttackType,
          effects: u.effects as BossEffect[],
          isMetaStriker: u.isMetaStriker,
        })),
      };
    }),
    ctps: ctps
      .map((c): Ctp => {
        const quality = c.quality as CtpQuality;
        const type = typeOf.get(c.type);
        return {
          id: c.id,
          type: c.type,
          quality,
          imagePath: c.imagePath,
          active: c.active,
          ...(type ? { color: type.colors[quality], typeName: type.name, typeNameEn: type.nameEn } : {}),
        };
      })
      .sort((x, y) => typeOrder(x.type) - typeOrder(y.type) || CTP_QUALITIES.indexOf(x.quality) - CTP_QUALITIES.indexOf(y.quality)),
    ctpTypes,
  };
}
