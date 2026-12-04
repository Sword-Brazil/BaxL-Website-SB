import { describe, expect, it } from "vitest";
import { scoreKey, seasonsWithWeekly, weekPoints, weekStartOf, weekStarts, weeklySeason, weeklySummary, weeklyTotal } from "@/models/rules/scores";

const ANCHOR = "2026-10-01"; // Dia 1 de um ciclo; a contagem começa no Dia 22 (2026-10-22).

describe("weekStarts", () => {
  it("da semana que está contando até a primeira contada", () => {
    expect(weekStartOf("2026-11-04", ANCHOR)).toBe("2026-10-29");
    expect(weekStarts(ANCHOR, "2026-11-06")).toEqual(["2026-11-05", "2026-10-29", "2026-10-22"]);
  });

  it("no dia do reset, antes das 22h, ainda é a semana que acaba", () => {
    expect(weekStarts(ANCHOR, "2026-11-05", true)).toEqual(["2026-10-29", "2026-10-22"]);
    expect(weekStarts(ANCHOR, "2026-11-05", false)[0]).toBe("2026-11-05");
  });
});

describe("weekPoints", () => {
  it("o total anotado vale; sem ele, a soma dos dias", () => {
    const scores = { [scoreKey("2026-10-30", "BAX")]: 1_000_000 };
    expect(weekPoints({ "2026-10-29": 9_000_000 }, scores, ANCHOR, "2026-10-29", "2026-11-10")).toEqual({ points: 9_000_000, source: "weekly" });
    const fromDays = weekPoints({}, scores, ANCHOR, "2026-10-29", "2026-11-10");
    expect(fromDays.source).toBe("daily");
    expect(fromDays.points).toBeGreaterThan(1_000_000); // + BA normal do dia
    expect(weekPoints({}, {}, ANCHOR, "2026-10-29", "2026-11-10")).toEqual({ points: null, source: null });
  });
});

describe("weeklySeason", () => {
  const weekly = { "2026-10-29": 10_000_000, "2026-11-05": 12_000_000, "2026-11-26": 15_000_000 };

  it("cada semana contra a mesma semana do mês anterior", () => {
    const weeks = weeklySeason(weekly, {}, ANCHOR, "2026-11-26", "2026-11-28");
    expect(weeks).toHaveLength(4);
    expect(weeks[0]).toMatchObject({ week: 1, start: "2026-11-26", current: 15_000_000, previous: 10_000_000, delta: 5_000_000, pct: 0.5, partial: true });
    expect(weeks[1]).toMatchObject({ week: 2, future: true, current: null, previous: 12_000_000 });
    expect(weeklyTotal(weeks)).toMatchObject({ current: 15_000_000, previous: 10_000_000 });
  });

  it("resumo: semana atual, anterior, temporada e melhor semana", () => {
    const s = weeklySummary(weekly, {}, ANCHOR, "2026-11-28")!;
    expect(s.seasonStart).toBe("2026-11-26");
    expect(s.week).toMatchObject({ start: "2026-11-26", current: 15_000_000 });
    expect(s.lastWeek).toMatchObject({ start: "2026-11-19", week: 4, current: null });
    expect(s.best).toEqual({ start: "2026-11-26", week: 1, points: 15_000_000 });
  });

  it("temporadas com algum total semanal", () => {
    expect(seasonsWithWeekly(weekly, {}, ANCHOR, "2026-11-28")).toEqual(["2026-11-26", "2026-10-29"]);
  });
});
