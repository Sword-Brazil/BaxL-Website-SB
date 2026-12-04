import { useMemo } from "react";
import { useTranslation } from "next-i18next/pages";
import { toast } from "sonner";
import { parseScoreKey, type ScoreMode } from "@/models/rules/scores";
import { useSelectionsStore } from "./stores/selectionsStore";

/** Um modo, só os totais semanais ou tudo. */
export type ResetScoresScope = ScoreMode | "WEEKLY" | "ALL";

/** Apaga as pontuações anotadas pelo jogador (um modo, os totais semanais ou todas); equipes e elenco ficam. */
export function useResetScoresViewModel() {
  const { t } = useTranslation("scores");
  const resetScores = useSelectionsStore((s) => s.resetScores);
  const scores = useSelectionsStore((s) => s.doc.scores);
  const weekly = useSelectionsStore((s) => s.doc.weeklyScores);
  const modesWithScores = useMemo(() => new Set(Object.keys(scores ?? {}).map((k) => parseScoreKey(k)?.mode)), [scores]);
  const hasWeekly = Object.keys(weekly ?? {}).length > 0;
  return {
    hasScores: (scope: ResetScoresScope) =>
      scope === "ALL" ? modesWithScores.size > 0 || hasWeekly : scope === "WEEKLY" ? hasWeekly : modesWithScores.has(scope),
    reset: (scope: ResetScoresScope) => {
      resetScores(scope === "ALL" ? undefined : scope);
      toast.success(scope === "ALL" ? t("reset.doneAll") : scope === "WEEKLY" ? t("reset.doneWeekly") : t("reset.doneMode", { mode: scope }));
    },
  };
}
