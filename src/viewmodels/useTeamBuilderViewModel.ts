import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCycle } from "@/models/api/cycle";
import { DISPLAY_SLOTS, type Slot } from "@/models/domain/enums";
import type { Criterion, MetaTeam, PriorityLists } from "@/models/domain/types";
import { compareWithMeta } from "@/models/rules/compare";
import { dayCtpId, equippedCtps, type CtpSlot } from "@/models/rules/ctpAssign";
import { matchesRestriction } from "@/models/rules/restriction";
import { freeTeamKeys } from "@/models/rules/selections";
import { hasMetaStrikerTags, metaStrikerOptions } from "@/models/rules/striker";
import { suggestTeam } from "@/models/rules/suggest";
import type { TeamKey, UserTeam } from "@/models/schemas/selections";
import { useSelectionsStore } from "./stores/selectionsStore";
import { useCatalogViewModel, type UniformRef } from "./useCatalogViewModel";

/**
 * Equipe pessoal de um dia (ou da BAI): candidatos do elenco (ou, na escolha livre, de todo o
 * catálogo) que atendem à restrição,
 * comparação com a Meta, sugestão, cópia da Meta/Alternativa e os CTPs de cada personagem: o 1 e o 2
 * ficam no personagem (valem em todos os dias) e cada dia escolhe qual dos dois usa.
 */
export function useTeamBuilderViewModel({
  teamKey,
  criteria,
  metaTeams,
  priority,
}: {
  teamKey: TeamKey;
  criteria: Criterion[];
  /** Meta (principal) primeiro, depois alternativas. */
  metaTeams: MetaTeam[];
  priority: PriorityLists;
}) {
  const catalog = useCatalogViewModel();
  const store = useSelectionsStore();
  const { doc, hydrated, equipCtp, applyTeamTo, setFreePick, setSyncFreeDays } = store;
  const cycle = useQuery({ queryKey: ["cycle"], queryFn: getCycle });
  const [armedCtp, setArmedCtp] = useState<string | null>(null);

  const owned = useMemo(() => new Set(doc.roster.ownedUniformIds), [doc.roster.ownedUniformIds]);
  const freePick = !!doc.freePick;
  // Personagens que podem entrar na equipe: o elenco ou, na escolha livre, todo traje ativo.
  const pool = useMemo(
    () =>
      freePick
        ? new Set(catalog.agents.filter((a) => a.active).flatMap((a) => a.uniforms.filter((u) => u.active).map((u) => u.id)))
        : owned,
    [freePick, owned, catalog.agents],
  );
  const equipment = doc.equipment;
  const agentIdOf = (uniformId: string) => catalog.uniformById(uniformId)?.agent.id;
  const team = useMemo(() => doc.teams[teamKey] ?? {}, [doc.teams, teamKey]);
  const meta = metaTeams.find((t) => t.isPrimary) ?? metaTeams[0] ?? null;
  /** CTP usado pelo uniforme nesta equipe: o do slot (1 ou 2) escolhido para o dia. */
  const ctpIdOf = (uniformId: string) =>
    dayCtpId(
      Object.values(team).find((p) => p?.uniformId === uniformId),
      equipment,
      agentIdOf(uniformId),
    ) ?? undefined;

  const candidates = useMemo<UniformRef[]>(
    () =>
      catalog.agents
        .filter((a) => a.active)
        .flatMap((agent) =>
          agent.uniforms
            .filter((u) => u.active && pool.has(u.id) && matchesRestriction(u, criteria, { strict: true }))
            .map((uniform) => ({ agent, uniform })),
        ),
    [catalog.agents, criteria, pool],
  );

  const comparison = useMemo(
    () =>
      meta
        ? compareWithMeta(team, meta, {
            ownedUniformIds: pool,
            agentOf: (u) => catalog.uniformById(u)?.agent.id,
            ctpTypeOf: (c) => catalog.ctpById(c)?.type,
            equippedCtpOf: ctpIdOf,
          })
        : null,
    // catalog.* são derivados de catalog.agents/ctps
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [team, meta, pool, equipment, catalog.agents, catalog.ctps],
  );

  const suggestion = useMemo(
    () => suggestTeam(pool, priority, criteria, (u) => catalog.uniformById(u)?.agent),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pool, priority, criteria, catalog.agents],
  );

  // Dia livre (sem restrição): os outros dias livres do mesmo modo (BAX com BAX, BAL com BAL). Com a
  // sincronização ligada, cada mudança nesta equipe vai junto para eles.
  const freeDays = criteria.length === 0 ? freeTeamKeys(cycle.data, teamKey) : [];
  const syncFreeDays = doc.syncFreeDays !== false;
  /** Depois de mudar a equipe: repete a equipe nova nos outros dias livres, se a sincronização estiver ligada. */
  const mirror = () => {
    if (!syncFreeDays || !freeDays.length) return;
    applyTeamTo(freeDays, useSelectionsStore.getState().doc.teams[teamKey] ?? {});
  };
  const applyTeam = (key: TeamKey, next: UserTeam) => {
    store.applyTeam(key, next);
    mirror();
  };
  const setCtpSlot = (key: TeamKey, slot: Slot, ctpSlot: CtpSlot) => {
    store.setCtpSlot(key, slot, ctpSlot);
    mirror();
  };

  /** Copia uma equipe Meta/Alternativa mantendo só o que o usuário possui (na escolha livre, tudo). */
  const copyTeam = (source: MetaTeam) => {
    const next: UserTeam = {};
    for (const m of source.members) {
      if (!pool.has(m.uniformId)) continue;
      // O Striker meta do Causador de Dano vem junto, se o jogador também tiver o Striker.
      const striker = m.isDamageDealer && m.strikerUniformId && pool.has(m.strikerUniformId) ? m.strikerUniformId : null;
      // O slot de CTP da Meta neste dia vira o do jogador (Metas antigas, sem slot, trazem o CTP do dia).
      next[m.slot] = { uniformId: m.uniformId, ctpSlot: m.ctpSlot, ctpId: m.ctpSlot ? null : m.ctpId, strikerUniformId: striker };
      // Personagem sem CTP no elenco do jogador recebe os CTPs da Meta para ele.
      const agent = catalog.uniformById(m.uniformId)?.agent;
      if (agent) {
        const own = equippedCtps(equipment, agent.id);
        if (!own.ctp1 && agent.metaCtp1Id) equipCtp(agent.id, agent.metaCtp1Id, 1);
        if (!own.ctp2 && agent.metaCtp2Id) equipCtp(agent.id, agent.metaCtp2Id, 2);
      }
    }
    applyTeam(teamKey, next);
    return Object.keys(next).length;
  };

  /** Equipa o CTP no slot (1 ou 2) que o personagem usa neste dia: vale em todos os dias desse slot. */
  const equipOnSlot = (slot: Slot, ctpId: string | null) => {
    const pick = team[slot];
    const agentId = pick ? agentIdOf(pick.uniformId) : undefined;
    if (!pick || !agentId) return;
    const ctpSlot = pick.ctpSlot ?? 1;
    equipCtp(agentId, ctpId, ctpSlot);
    // Equipe antiga com CTP só deste dia: passa a usar o slot.
    if (!pick.ctpSlot) setCtpSlot(teamKey, slot, ctpSlot);
  };

  const hasTeam = Object.values(team).some(Boolean);
  const filledFreeDays = freeDays.filter((k) => Object.values(doc.teams[k] ?? {}).some(Boolean));
  const sameTeam = (k: string) => JSON.stringify(doc.teams[k] ?? {}) === JSON.stringify(team);

  return {
    catalog,
    team,
    /** Outros dias livres do mesmo modo; vazio se este dia tiver restrição (ou for a BAI). */
    freeDays: hasTeam ? freeDays : [],
    /** Este é um dia livre (dá para sincronizar com os outros)? Quantos são os outros. */
    isFreeDay: criteria.length === 0 && freeDays.length > 0,
    otherFreeDays: freeDays.length,
    syncFreeDays,
    /** Liga a sincronização; ao ligar, os outros dias livres ficam iguais a este. */
    setSyncFreeDays: (on: boolean) => {
      setSyncFreeDays(on);
      if (on && hasTeam) applyTeamTo(freeDays, team);
    },
    /** Algum outro dia livre está com equipe diferente desta? */
    freeDaysDiffer: freeDays.some((k) => !sameTeam(k)),
    /** Quantos desses dias já têm equipe montada. */
    filledFreeDays: filledFreeDays.length,
    /** Copia esta equipe para os outros dias livres: só nos vazios ou em todos. Devolve quantos. */
    applyToFreeDays: (onlyEmpty: boolean) => {
      const keys = onlyEmpty ? freeDays.filter((k) => !filledFreeDays.includes(k)) : freeDays;
      if (keys.length) applyTeamTo(keys, team);
      return keys.length;
    },
    metaTeams,
    /** Na ordem da tela: Esquerda · Líder · Direita. */
    slots: DISPLAY_SLOTS.map((slot) => {
      const pick = team[slot];
      const ref = pick ? catalog.uniformById(pick.uniformId) : null;
      const own = ref ? equippedCtps(equipment, ref.agent.id) : { ctp1: null, ctp2: null };
      /** Equipe antiga: CTP escolhido só para este dia, fora dos slots do personagem. */
      const legacyCtp = !!pick?.ctpId && !pick.ctpSlot;
      return {
        slot,
        pick: pick ?? null,
        ref,
        ctp: ref ? catalog.ctpById(dayCtpId(pick, equipment, ref.agent.id)) : null,
        ctp1: catalog.ctpById(own.ctp1),
        ctp2: catalog.ctpById(own.ctp2),
        /** Slot usado neste dia (null = CTP antigo só deste dia). */
        ctpSlot: legacyCtp ? null : ((pick?.ctpSlot ?? 1) as CtpSlot),
        striker: team[slot]?.strikerUniformId ? catalog.uniformById(team[slot]!.strikerUniformId!) : null,
        /** Striker da Meta para esta posição (quando ela é Causadora de Dano), como referência. */
        metaStriker: (() => {
          const m = meta?.members.find((x) => x.slot === slot);
          return m?.isDamageDealer && m.strikerUniformId ? catalog.uniformById(m.strikerUniformId) : null;
        })(),
        comparison: comparison?.[slot] ?? null,
        metaRef: meta ? catalog.uniformById(meta.members.find((m) => m.slot === slot)?.uniformId ?? "") : null,
      };
    }),
    candidates,
    hasRoster: owned.size > 0,
    /** Escolha livre: todos os personagens, só com a restrição do dia (sem preencher o elenco). */
    freePick,
    setFreePick,
    isOwned: (uniformId: string) => owned.has(uniformId),
    suggestion,
    hydrated,
    setSlot: (slot: Slot, uniformId: string) => {
      store.setSlot(teamKey, slot, uniformId, agentIdOf);
      mirror();
    },
    clearSlot: (slot: Slot) => {
      store.clearSlot(teamKey, slot);
      mirror();
    },
    setStriker: (slot: Slot, strikerUniformId: string | null) => {
      store.setStriker(teamKey, slot, strikerUniformId);
      mirror();
    },
    /**
     * Strikers possíveis para a posição: os mesmos personagens liberados para a equipe, menos o
     * próprio, só entre os marcados como Striker meta no catálogo.
     */
    strikerOptions: (slot: Slot): UniformRef[] => {
      const own = team[slot] ? agentIdOf(team[slot]!.uniformId) : undefined;
      return metaStrikerOptions(
        catalog.agents
          .filter((a) => a.active && a.id !== own)
          .flatMap((agent) => agent.uniforms.filter((u) => u.active && pool.has(u.id)).map((uniform) => ({ agent, uniform }))),
        hasMetaStrikerTags(catalog.agents),
      );
    },
    applySuggestion: () => suggestion && applyTeam(teamKey, suggestion),
    copyTeam,

    // CTPs: um único comando para arrastar e soltar, toque e teclado; vai para o slot usado no dia.
    armedCtp,
    armCtp: (ctpId: string | null) => setArmedCtp((cur) => (cur === ctpId ? null : ctpId)),
    dropCtp: (slot: Slot, ctpId: string) => equipOnSlot(slot, ctpId),
    /** Paleta de Strikers (arrastar no PC): os Striker meta liberados para a equipe. */
    strikerPalette: metaStrikerOptions(
      catalog.agents
        .filter((a) => a.active)
        .flatMap((agent) => agent.uniforms.filter((u) => u.active && pool.has(u.id)).map((uniform) => ({ agent, uniform }))),
      hasMetaStrikerTags(catalog.agents),
    ),
    /** Solta um Striker no personagem; false se a posição está vazia ou é o próprio personagem. */
    dropStriker: (slot: Slot, strikerUniformId: string) => {
      const pick = team[slot];
      if (!pick || agentIdOf(pick.uniformId) === agentIdOf(strikerUniformId)) return false;
      store.setStriker(teamKey, slot, strikerUniformId);
      mirror();
      return true;
    },
    tapSlot: (slot: Slot) => {
      if (armedCtp && team[slot]) {
        equipOnSlot(slot, armedCtp);
        setArmedCtp(null);
      }
    },
    removeCtp: (slot: Slot) => equipOnSlot(slot, null),
    chooseCtpSlot: (slot: Slot, ctpSlot: CtpSlot) => team[slot] && setCtpSlot(teamKey, slot, ctpSlot),
  };
}

export type TeamBuilderViewModel = ReturnType<typeof useTeamBuilderViewModel>;
