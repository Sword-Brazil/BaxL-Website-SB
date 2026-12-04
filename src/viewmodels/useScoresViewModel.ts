import { useEffect, useState } from "react";
import { SLOTS, type SeasonId } from "@/models/domain/enums";
import { brtDateKey } from "@/models/rules/battleClock";
import { dayCtpId } from "@/models/rules/ctpAssign";
import {
  SCORES_FIRST_DATE,
  SCORES_UNLOCK_AT,
  compare,
  dateRange,
  gameDayOf,
  modesOfDay,
  normalBaOf,
  normalBaPointsOf,
  phasesOfDay,
  previousSeasonDate,
  scoreEntries,
  scoreKey,
  scoreSummary,
  seasonDays,
  seasonTotal,
  seasonWeeks,
  seasonsWithScores,
  seasonsWithWeekly,
  weekPoints,
  weekStarts,
  weeklySeason,
  weeklySummary,
  weeklyTotal,
  type ScoreMode,
  type ScorePhase,
  type ScoresLayout,
} from "@/models/rules/scores";
import { useSelectionsStore } from "./stores/selectionsStore";
import { useBattleClockViewModel } from "./useBattleClockViewModel";
import { useCatalogViewModel } from "./useCatalogViewModel";

/**
 * Minhas pontuações: o jogador preenche a pontuação de cada dia e modo e compara cada dia e semana
 * com o mesmo dia e semana da temporada anterior (a BA reinicia a cada 28 dias), ao lado da equipe
 * que montou para o dia. Fica bloqueada até o reset semanal de 22/10/2026 às 22h (horário do
 * servidor), quando a contagem começa.
 */
export function useScoresViewModel() {
  const { clock, settings, season: gameSeason, isLoading: clockLoading, isError, refetch } = useBattleClockViewModel();
  const catalog = useCatalogViewModel();
  const { doc, hydrated, setScore, setScoreSeason, setWeeklyScore, setScoresLayout } = useSelectionsStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null);
  /** Temporada dos gráficos (data do Dia 1); null = a atual. */
  const [seasonChoice, setSeason] = useState<string | null>(null);


  // Sem useMemo: o React Compiler memoriza os cálculos abaixo.
  const scores = doc.scores ?? {};
  const weekly = doc.weeklyScores ?? {};
  /** Por dia (cada dia e modo) ou por semana (só o total de cada semana). */
  const layout: ScoresLayout = doc.scoresLayout ?? "daily";
  const beforeReset = !!clock?.beforeWeeklyReset;
  const anchor = settings ? brtDateKey(settings.cycleAnchor) : null;
  const today = clock ? brtDateKey(clock.dayStart) : null;
  const now = clock ? Date.parse(clock.now) : null;
  const locked = now === null || now < Date.parse(SCORES_UNLOCK_AT);
  const msToUnlock = now === null ? 0 : Math.max(0, Date.parse(SCORES_UNLOCK_AT) - now);

  // Dias que dá para preencher: do primeiro dia contado até hoje (o mais recente primeiro).
  const dates = today ? dateRange(SCORES_FIRST_DATE, today).reverse() : [];
  const date = selected && dates.includes(selected) ? selected : (dates[0] ?? null);
  const day = date && anchor ? gameDayOf(date, anchor) : null;

  /** A equipe que o jogador montou para o dia do ciclo e o modo, com o CTP do slot do dia. */
  const teamOf = (cycleDay: number, mode: ScoreMode) => {
    const team = doc.teams[mode === "BAI" ? "BAI" : `${mode}-${cycleDay}`];
    return team
      ? SLOTS.flatMap((slot) => {
          const pick = team[slot];
          return pick
            ? [
                {
                  slot,
                  uniformId: pick.uniformId,
                  ctpId: dayCtpId(pick, doc.equipment, catalog.uniformById(pick.uniformId)?.agent.id),
                  strikerUniformId: pick.strikerUniformId ?? null,
                },
              ]
            : [];
        })
      : [];
  };

  const current = today && anchor ? gameDayOf(today, anchor) : null;
  // No dia do reset, antes das 22h, os cartões ainda mostram a semana e a temporada que acabam.
  const summary = anchor && today ? scoreSummary(scores, anchor, today, !!clock?.beforeWeeklyReset) : null;
  const seasons = anchor && today ? (layout === "weekly" ? seasonsWithWeekly(weekly, scores, anchor, today) : seasonsWithScores(scores, anchor, today)) : [];
  const season = seasonChoice && seasons.includes(seasonChoice) ? seasonChoice : (summary?.counted.seasonStart ?? null);

  // Modo semanal: semanas que dá para anotar (a que está contando primeiro) e as 4 da temporada escolhida.
  const weekList = anchor && today ? weekStarts(anchor, today, beforeReset) : [];
  const week = selectedWeek && weekList.includes(selectedWeek) ? selectedWeek : (weekList[0] ?? null);
  const weeklyWeeks = anchor && today && season ? weeklySeason(weekly, scores, anchor, season, today, beforeReset) : [];
  // Cada dia e semana da temporada escolhida contra o mesmo dia e semana da anterior.
  const days = anchor && today && season ? seasonDays(scores, anchor, season, today) : [];
  const weeks = anchor && today && season ? seasonWeeks(scores, anchor, season, today) : [];

  // Temporada do jogo (par de efeitos) que vale agora é a do ciclo que os cartões contam. Ela fica
  // guardada no ciclo assim que ele tem pontuação, para o nome continuar depois que a administração
  // trocar a temporada (sem histórico no servidor).
  const countedSeason = summary?.counted.seasonStart ?? null;
  const countedHasScores = !!anchor && !!countedSeason && scoreEntries(scores, anchor).some((e) => e.seasonStart === countedSeason);
  const unlocked = hydrated && now !== null && now >= Date.parse(SCORES_UNLOCK_AT);
  useEffect(() => {
    if (unlocked && countedHasScores && countedSeason && gameSeason) setScoreSeason(countedSeason, gameSeason.id);
  }, [unlocked, countedHasScores, countedSeason, gameSeason, setScoreSeason]);
  /** Temporada do jogo de um ciclo (Dia 1): a guardada, ou a atual para o ciclo que está contando. */
  const gameSeasonOf = (start: string): SeasonId | null =>
    doc.scoreSeasons?.[start] ?? (start === countedSeason ? (gameSeason?.id ?? null) : null);

  // Histórico: mais recente primeiro, cada registro contra o mesmo dia e modo do mês anterior, com a
  // BA normal que entrou junto.
  const history = anchor
    ? scoreEntries(scores, anchor)
        .map((e) => ({
          ...e,
          ...compare(e.points, scores[scoreKey(previousSeasonDate(e.date), e.mode, e.phase)] ?? null),
          // A BA normal da parte do dia aparece uma vez: na BAX, ou na BAL se a BAX não foi anotada.
          normal:
            e.mode === "BAX" || (e.mode === "BAL" && scores[scoreKey(e.date, "BAX", e.phase)] === undefined)
              ? normalBaOf(scores, e.date, e.phase, anchor)
              : null,
        }))
        .reverse()
    : [];

  return {
    catalog,
    isLoading: clockLoading || !hydrated || catalog.isLoading,
    isError: isError || catalog.isError,
    retry: () => {
      refetch();
      catalog.refetch();
    },
    locked,
    msToUnlock,
    unlockAt: SCORES_UNLOCK_AT,
    today,
    dates,
    date,
    setDate: setSelected,
    day,
    modes: day ? modesOfDay(day) : [],
    /** No dia do reset: antes e depois das 22h; nos outros dias, uma parte só. */
    phases: day ? phasesOfDay(day) : [],
    /** Parte do dia de hoje que está valendo agora (antes ou depois do reset das 22h). */
    currentPhase: (clock?.beforeWeeklyReset ? "pre" : "post") as ScorePhase,
    dayOf: (d: string) => (anchor ? gameDayOf(d, anchor) : null),
    scoreOf: (d: string, mode: ScoreMode, phase: ScorePhase = "post") => scores[scoreKey(d, mode, phase)] ?? null,
    setScore: (d: string, mode: ScoreMode, points: number | null, phase: ScorePhase = "post") => {
      if (!locked && dates.includes(d) && (anchor ? phasesOfDay(gameDayOf(d, anchor)).includes(phase) : false)) setScore(d, mode, points, phase);
    },
    teamOf,
    /** BA normal do dia (null na BAI): os pontos fixos e em quantas partes do dia já entraram no total. */
    normalOf: (d: string) => {
      if (!anchor) return null;
      const points = normalBaPointsOf(gameDayOf(d, anchor).cycleDay);
      if (points === null) return null;
      const counted = (["pre", "post"] as const).filter((p) => normalBaOf(scores, d, p, anchor) !== null).length;
      return { points, counted };
    },
    seasons,
    season,
    setSeason,
    days,
    weeks,
    /** Total da temporada escolhida (soma das semanas) contra a anterior. */
    total: seasonTotal(weeks),
    gameSeasonOf,
    summary,
    history,
    current,
    nickname: doc.nickname ?? "",
    layout,
    setLayout: setScoresLayout,
    weekly: {
      /** Semanas que dá para anotar, a que está contando primeiro (data do dia do reset que a abre). */
      weeks: weekList,
      week,
      setWeek: setSelectedWeek,
      /** Total da semana (anotado ou soma dos dias) e de onde veio. */
      pointsOf: (start: string) => (anchor && today ? weekPoints(weekly, scores, anchor, start, today) : { points: null, source: null }),
      /** O total anotado (null se a semana usa a soma dos dias ou está vazia). */
      typedOf: (start: string) => weekly[start] ?? null,
      setPoints: (start: string, points: number | null) => {
        if (!locked && weekList.includes(start)) setWeeklyScore(start, points);
      },
      /** Semana do ciclo (1–4) e temporada de uma semana. */
      infoOf: (start: string) => (anchor ? gameDayOf(start, anchor) : null),
      /** Uma semana (de qualquer temporada) contra a mesma semana do mês anterior. */
      weekOf: (start: string) =>
        anchor && today
          ? (weeklySeason(weekly, scores, anchor, gameDayOf(start, anchor).seasonStart, today, beforeReset).find((w) => w.start === start) ?? null)
          : null,
      seasonWeeks: weeklyWeeks,
      total: weeklyTotal(weeklyWeeks),
      summary: anchor && today ? weeklySummary(weekly, scores, anchor, today, beforeReset) : null,
    },
  };
}

export type ScoresViewModel = ReturnType<typeof useScoresViewModel>;
