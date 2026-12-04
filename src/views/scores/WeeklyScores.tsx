// Modo semanal das pontuações: o jogador anota só o total de cada semana e acompanha a evolução
// contra a mesma semana do mês anterior (a BA reinicia a cada 28 dias), com imagens para compartilhar.
import type { ReactNode } from "react";
import { useTranslation } from "next-i18next/pages";
import { DownloadIcon, ImageIcon, Share2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addDays, type Comparison, type WeeklyWeek } from "@/models/rules/scores";
import { useExportImageViewModel } from "@/viewmodels/useExportImageViewModel";
import type { ScoresViewModel } from "@/viewmodels/useScoresViewModel";
import {
  CompareArea,
  CompareTable,
  GrowthArea,
  GrowthBadge,
  ScoreInput,
  StatCard,
  useFormat,
  useSeasonName,
  type CompareRow,
} from "./scoreParts";

/** "29/10 – 04/11": do dia do reset que abre a semana até a véspera do próximo. */
function useWeekRange() {
  const f = useFormat();
  return (start: string) => `${f.date(start)} – ${f.date(addDays(start, 6))}`;
}

function WeeklySummaryCards({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const range = useWeekRange();
  const seasonName = useSeasonName();
  const s = vm.weekly.summary;
  if (!s) return null;
  const none: Comparison = { current: null, previous: null, delta: null, pct: null };
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label={t("weekly.cards.week", { n: s.week?.week ?? 1 })}
        cmp={s.week ?? none}
        footer={s.week ? `${range(s.week.start)} · ${t("weekly.inProgress")}` : undefined}
      />
      <StatCard
        label={t("weekly.cards.lastWeek")}
        cmp={s.lastWeek ?? none}
        footer={s.lastWeek ? `${t("compare.week", { n: s.lastWeek.week })} · ${range(s.lastWeek.start)}` : undefined}
      />
      <StatCard
        label={seasonName(vm.gameSeasonOf(s.seasonStart), t("cards.season"))}
        cmp={s.season}
        footer={t("weekly.cards.seasonFooter", { date: f.date(s.seasonStart) })}
      />
      <Card className="bg-linear-to-t from-energy/5 to-card">
        <CardHeader>
          <CardDescription>{t("weekly.cards.best")}</CardDescription>
          <CardTitle className="font-heading text-2xl font-bold tabular-nums sm:text-3xl">{s.best ? f.n(s.best.points) : "—"}</CardTitle>
        </CardHeader>
        <CardFooter className="text-xs text-muted-foreground">
          {s.best ? `${t("compare.week", { n: s.best.week })} · ${range(s.best.start)}` : t("weekly.cards.bestNone")}
        </CardFooter>
      </Card>
    </div>
  );
}

/** Janela com a prévia da imagem e os botões de baixar e (no celular) compartilhar. */
function ExportDialog({ name, label, title, children }: { name: string; label: string; title: string; children: ReactNode }) {
  const { t } = useTranslation("scores");
  const { ref, exportPng, sharePng, canShare, isExporting } = useExportImageViewModel(name);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <ImageIcon data-icon="inline-start" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("weekly.export.text")}</DialogDescription>
        </DialogHeader>
        {/* p-3: a imagem sai com uma margem da cor do fundo, sem cortar a borda do cartão. */}
        <div ref={ref} className="bg-background p-3">
          {children}
        </div>
        <DialogFooter>
          {canShare && (
            <Button variant="outline" onClick={sharePng} disabled={isExporting}>
              <Share2Icon data-icon="inline-start" />
              {t("weekly.export.share")}
            </Button>
          )}
          <Button onClick={exportPng} disabled={isExporting}>
            <DownloadIcon data-icon="inline-start" />
            {t("weekly.export.download")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Topo das imagens: logo, nome da aliança e de quem é a pontuação. */
function ShareHeader({ vm, title, subtitle }: { vm: ScoresViewModel; title: string; subtitle: string }) {
  const { t } = useTranslation(["scores", "common"]);
  return (
    <div className="flex items-center gap-3">
      {/* <img> comum: o next/image carrega aos poucos e pode sair vazio na imagem exportada. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="" width={497} height={512} className="h-11 w-auto shrink-0" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="font-heading text-lg font-extrabold">{title}</p>
        <p className="text-xs text-pretty text-muted-foreground">{subtitle}</p>
      </div>
      <div className="text-right leading-tight">
        <p className="text-[0.65rem] text-muted-foreground uppercase">{t("common:brand.name")}</p>
        {vm.nickname && <p className="max-w-32 truncate text-sm font-semibold">{vm.nickname}</p>}
      </div>
    </div>
  );
}

/** Mês anterior e diferença, com a cor do ganho ou da perda. */
function VsPrevious({ cmp }: { cmp: Comparison }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  if (cmp.previous === null) return <span className="text-muted-foreground">{t("compare.noPrevious")}</span>;
  return (
    <span className="text-muted-foreground">
      {t("compare.previousWas", { value: f.n(cmp.previous) })}
      {cmp.delta !== null && <span className={cmp.delta >= 0 ? "text-gain" : "text-loss"}> ({f.signed(cmp.delta)})</span>}
    </span>
  );
}

/** Imagem de uma semana: o total, o crescimento e a mesma semana do mês anterior. */
function WeekShareCard({ vm, week }: { vm: ScoresViewModel; week: WeeklyWeek }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const range = useWeekRange();
  const seasonName = useSeasonName();
  const season = addDays(week.start, -(week.week - 1) * 7);
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-linear-to-br from-energy/10 via-card to-card p-4 shadow-sm">
      <ShareHeader
        vm={vm}
        title={t("weekly.export.weekTitle")}
        subtitle={seasonName(vm.gameSeasonOf(season), `${t("compare.week", { n: week.week })} · ${range(week.start)}`)}
      />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">
            {t("compare.week", { n: week.week })}
            {week.partial && ` · ${t("weekly.inProgress")}`}
          </p>
          <p className="font-heading text-4xl font-extrabold tabular-nums">{week.current === null ? "—" : f.n(week.current)}</p>
        </div>
        <GrowthBadge cmp={week} className="h-7 px-2.5 text-sm" />
      </div>
      <p className="text-xs">
        <VsPrevious cmp={week} />
      </p>
      <p className="text-[0.65rem] text-muted-foreground">{t("weekly.export.footer")}</p>
    </div>
  );
}

/** Imagem do mês: as 4 semanas da temporada com barras contra o mês anterior e o total. */
function SeasonShareCard({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const range = useWeekRange();
  const seasonName = useSeasonName();
  const weeks = vm.weekly.seasonWeeks;
  const season = vm.season ?? weeks[0]?.start ?? "";
  const max = Math.max(1, ...weeks.flatMap((w) => [w.current ?? 0, w.previous ?? 0]));
  const total = vm.weekly.total;
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-linear-to-br from-energy/10 via-card to-card p-4 shadow-sm">
      <ShareHeader
        vm={vm}
        title={t("weekly.export.seasonTitle")}
        subtitle={seasonName(vm.gameSeasonOf(season), `${f.date(season)} – ${f.date(addDays(season, 27))}`)}
      />
      <div className="flex flex-col gap-3">
        {weeks.map((w) => (
          <div key={w.start} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-baseline sm:gap-1.5">
                <span className="font-medium">{t("compare.week", { n: w.week })}</span>
                <span className="text-[0.7rem] text-muted-foreground">
                  {range(w.start)}
                  {w.partial && ` · ${t("weekly.inProgress")}`}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="font-heading text-sm font-bold tabular-nums">{w.current === null ? "—" : f.n(w.current)}</span>
                <GrowthBadge cmp={w} />
              </span>
            </div>
            {/* Barra cheia: esta temporada; barra fina: a mesma semana do mês anterior. */}
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-gain" style={{ width: `${((w.current ?? 0) / max) * 100}%` }} />
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-muted-foreground/60" style={{ width: `${((w.previous ?? 0) / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-energy/5 px-3 py-2">
        <span className="text-xs text-muted-foreground">{t("weekly.export.total")}</span>
        <span className="flex items-center gap-2">
          <span className="font-heading text-xl font-extrabold tabular-nums">{total.current === null ? "—" : f.n(total.current)}</span>
          <GrowthBadge cmp={total} />
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.65rem] text-muted-foreground">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="h-2 w-4 rounded-full bg-gain" />
            {t("compare.current")}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1 w-4 rounded-full bg-muted-foreground/60" />
            {t("compare.previous")}
          </span>
        </span>
        <span>{t("weekly.export.footer")}</span>
      </div>
    </div>
  );
}

/** Anotar o total de uma semana (por padrão, a que está contando). */
function WeeklyEntryCard({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const range = useWeekRange();
  const w = vm.weekly;
  const start = w.week;
  if (!start) return null;
  const points = w.pointsOf(start);
  const typed = w.typedOf(start);
  const shareWeek = w.weekOf(start);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("weekly.entry.title")}</CardTitle>
        <CardDescription>{t("weekly.entry.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium">{t("weekly.entry.week")}</span>
          <Select
            value={start}
            onValueChange={(v) => {
              w.setWeek(v);
              // Mostra nos gráficos a temporada da semana escolhida.
              const s = w.infoOf(v)?.seasonStart;
              if (s) vm.setSeason(s);
            }}
          >
            <SelectTrigger className="w-full" aria-label={t("weekly.entry.week")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {w.weeks.map((s, i) => (
                <SelectItem key={s} value={s}>
                  {t("compare.week", { n: w.infoOf(s)?.week ?? 1 })} · {range(s)}
                  {i === 0 && ` (${t("weekly.inProgress")})`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium">{t("weekly.entry.points")}</span>
          <ScoreInput value={typed} onSave={(v) => w.setPoints(start, v)} label={t("weekly.entry.points")} />
          {typed === null && points.source === "daily" && (
            <span className="text-xs text-muted-foreground">{t("weekly.entry.fromDays", { value: f.n(points.points ?? 0) })}</span>
          )}
          {shareWeek && (
            <span className="text-xs">
              <VsPrevious cmp={shareWeek} />
            </span>
          )}
        </div>
        {shareWeek && shareWeek.current !== null && (
          <div className="flex justify-end sm:col-span-2">
            <ExportDialog name={`semana-${start}`} label={t("weekly.export.weekButton")} title={t("weekly.export.weekTitle")}>
              <WeekShareCard vm={vm} week={shareWeek} />
            </ExportDialog>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Evolução semana a semana da temporada escolhida contra as mesmas semanas do mês anterior. */
function WeeklyPerformanceCard({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const range = useWeekRange();
  const seasonName = useSeasonName();
  const seasonLabel = (start: string) => seasonName(vm.gameSeasonOf(start), `${f.date(start)} – ${f.date(addDays(start, 27))}`);
  const rows: CompareRow[] = vm.weekly.seasonWeeks.map((w) => ({
    ...w,
    label: t("compare.week", { n: w.week }),
    detail: `${range(w.start)}${w.partial ? ` · ${t("weekly.inProgress")}` : ""}${w.source === "daily" ? ` · ${t("weekly.chart.fromDays")}` : ""}`,
  }));
  const empty = !rows.some((r) => r.current !== null || r.previous !== null);
  const total = vm.weekly.total;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("weekly.chart.title")}</CardTitle>
        <CardDescription>{t("weekly.chart.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="relative flex flex-col gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {vm.season && (
            <Select value={vm.season} onValueChange={vm.setSeason}>
              <SelectTrigger className="w-full min-w-0 sm:w-auto sm:min-w-72" aria-label={t("chart.season")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {vm.seasons.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t("chart.seasonOption", { range: seasonLabel(s) })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {!empty && (
            <div className="flex justify-end">
              <ExportDialog name={`mes-${vm.season ?? ""}`} label={t("weekly.export.seasonButton")} title={t("weekly.export.seasonTitle")}>
                <SeasonShareCard vm={vm} />
              </ExportDialog>
            </div>
          )}
        </div>
        {total.current !== null && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-energy/5 px-3 py-2">
            <span className="text-xs text-muted-foreground">{t("chart.total")}</span>
            <span className="font-heading text-xl font-bold tabular-nums">{f.n(total.current)}</span>
            <GrowthBadge cmp={total} />
            {total.previous !== null && <span className="text-xs text-muted-foreground">{t("compare.previousWas", { value: f.n(total.previous) })}</span>}
          </div>
        )}
        {empty && (
          <p className="absolute inset-x-6 top-1/3 z-10 rounded-md border border-dashed bg-card/90 p-6 text-center text-sm text-muted-foreground">
            {t("weekly.chart.empty")}
          </p>
        )}
        <div className={cn("flex flex-col gap-4", empty && "pointer-events-none opacity-30")}>
          <CompareArea id="weekly" data={rows} />
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">{t("compare.growthTitleWeek")}</span>
            <GrowthArea id="weekly-growth" data={rows} />
          </div>
          <CompareTable rows={rows} unit={t("compare.weekColumn")} />
        </div>
      </CardContent>
    </Card>
  );
}

/** Tela de pontuações no modo semanal. */
export function WeeklyScores({ vm }: { vm: ScoresViewModel }) {
  return (
    <>
      <WeeklySummaryCards vm={vm} />
      <WeeklyEntryCard vm={vm} />
      <WeeklyPerformanceCard vm={vm} />
    </>
  );
}
