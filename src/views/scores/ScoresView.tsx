import Link from "next/link";
import { useTranslation } from "next-i18next/pages";
import { LockIcon, Trash2Icon, TrophyIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WEEKDAYS, weekdayOf } from "@/models/domain/enums";
import { SCORE_MODES, SCORES_LAYOUTS, addDays } from "@/models/rules/scores";
import { useResetScoresViewModel, type ResetScoresScope } from "@/viewmodels/useResetScoresViewModel";
import { useScoresViewModel, type ScoresViewModel } from "@/viewmodels/useScoresViewModel";
import { HelpHint } from "@/views/layout/HelpHint";
import { MODE_VISUALS } from "@/views/shared/modeVisuals";
import { QueryState } from "@/views/shared/QueryState";
import { TeamStrip } from "@/views/shared/TeamStrip";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  COMPACT_TABLE,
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
import { WeeklyScores } from "./WeeklyScores";


/** Antes do reset das 22h: cadeado e contagem regressiva. */
function Locked({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  const h = Math.floor(vm.msToUnlock / 3_600_000);
  const m = Math.floor((vm.msToUnlock % 3_600_000) / 60_000);
  return (
    <Card className="mx-auto w-full max-w-xl text-center">
      <CardHeader className="items-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-energy/10 text-energy">
          <LockIcon className="size-6" />
        </span>
        <CardTitle className="font-heading text-xl">{t("locked.title")}</CardTitle>
        <CardDescription className="text-pretty">{t("locked.text")}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="font-heading text-3xl font-bold tabular-nums text-energy">
          {h}h {String(m).padStart(2, "0")}min
        </p>
        <p className="text-xs text-muted-foreground">{t("locked.countdown")}</p>
      </CardContent>
    </Card>
  );
}


function SummaryCards({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  const seasonName = useSeasonName();
  const f = useFormat();
  const s = vm.summary;
  if (!s) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label={t("cards.today")} cmp={s.today} footer={t("cards.todayFooter")} />
      {/* No dia do reset, antes das 22h, ainda é a semana (e a temporada) que acaba. */}
      <StatCard
        label={t("cards.week", { n: s.counted.week })}
        cmp={s.week}
        footer={t("cards.weekFooter")}
        note={s.lastWeek === null ? undefined : t("cards.lastWeek", { value: f.n(s.lastWeek) })}
      />
      <StatCard
        label={seasonName(vm.gameSeasonOf(s.counted.seasonStart), t("cards.season"))}
        cmp={s.season}
        footer={t("cards.seasonFooter", { count: s.seasonDays, date: f.date(s.counted.seasonStart) })}
      />
      <Card className="bg-linear-to-t from-energy/5 to-card">
        <CardHeader>
          <CardDescription>{t("cards.best")}</CardDescription>
          <CardTitle className="font-heading text-2xl font-bold tabular-nums sm:text-3xl">{s.best ? f.n(s.best.total) : "—"}</CardTitle>
        </CardHeader>
        <CardFooter className="text-xs text-muted-foreground">
          {s.best
            ? `${t("cards.bestFooter", { day: vm.dayOf(s.best.date)?.cycleDay, date: f.date(s.best.date) })}${s.best.split ? ` · ${t(`entry.phase.${s.best.phase}`)}` : ""}`
            : t("cards.bestNone")}
        </CardFooter>
      </Card>
    </div>
  );
}


/** Preencher a pontuação de um dia: um campo por modo, ao lado da equipe montada para ele. */
function EntryCard({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation(["scores", "common"]);
  const f = useFormat();
  const dayLabel = (d: string) => {
    const g = vm.dayOf(d);
    if (!g) return d;
    const weekday = t(`common:weekdays.${WEEKDAYS[(g.cycleDay - 1) % 7]}`);
    return `${t("common:day", { number: g.cycleDay })} · ${weekday} ${f.date(d)}${d === vm.today ? ` · ${t("scores:entry.today")}` : ""}`;
  };
  if (!vm.date || !vm.day) return null;
  const normal = vm.normalOf(vm.date);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("scores:entry.title")}</CardTitle>
        <CardDescription>{t("scores:entry.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Select value={vm.date} onValueChange={vm.setDate}>
          <SelectTrigger className="w-full sm:w-72" aria-label={t("scores:entry.day")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {vm.dates.map((d) => (
              <SelectItem key={d} value={d}>
                {dayLabel(d)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className={cn("grid gap-4", vm.modes.length > 1 && "lg:grid-cols-2")}>
          {vm.modes.map((mode) => {
            const team = vm.teamOf(vm.day!.cycleDay, mode);
            return (
              <div
                key={mode}
                className={cn("flex flex-col gap-3 rounded-lg border p-3", MODE_VISUALS[mode].border, MODE_VISUALS[mode].tint)}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={MODE_VISUALS[mode].badge}>{mode}</Badge>
                  <span className="text-xs text-muted-foreground">{t("scores:entry.points")}</span>
                </div>
                {/* Dia do reset: antes das 22h conta na semana que acaba; depois, na semana nova. */}
                {vm.phases.map((phase) => (
                  <div key={phase} className="flex flex-col gap-1">
                    {vm.phases.length > 1 && (
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                        <span className="font-medium">{t(`scores:entry.phase.${phase}`)}</span>
                        <span className="text-muted-foreground">
                          {t("scores:entry.countsFor", { n: phase === "pre" ? (vm.day!.week === 1 ? 4 : vm.day!.week - 1) : vm.day!.week })}
                        </span>
                        {vm.date === vm.today && phase === vm.currentPhase && (
                          <Badge variant="outline" className="h-4 px-1.5 text-[0.6rem] text-energy">
                            {t("scores:entry.now")}
                          </Badge>
                        )}
                      </span>
                    )}
                    <ScoreInput
                      key={`${vm.date}-${mode}-${phase}`}
                      value={vm.scoreOf(vm.date!, mode, phase)}
                      onSave={(v) => vm.setScore(vm.date!, mode, v, phase)}
                      label={`${mode} · ${dayLabel(vm.date!)}${vm.phases.length > 1 ? ` · ${t(`scores:entry.phase.${phase}`)}` : ""}`}
                    />
                  </div>
                ))}
                {team.length ? (
                  <TeamStrip label={t("scores:entry.myTeam")} tone="mine" members={team} catalog={vm.catalog} />
                ) : (
                  <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    {t("scores:entry.noTeam")}
                    <Button asChild size="xs" variant="outline">
                      <Link href={`/?montar=${mode}-${vm.day!.cycleDay}`}>{t("scores:entry.buildTeam")}</Link>
                    </Button>
                  </p>
                )}
              </div>
            );
          })}
        </div>
        {/* BA normal: pontos fixos do dia, somados sozinhos com a BAX ou a BAL (no reset, antes e depois das 22h). */}
        {normal && (
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
            <span className={cn("font-medium tabular-nums", normal.counted ? "text-gain" : "text-foreground")}>
              + {f.n(normal.points * Math.max(1, normal.counted))}
            </span>
            <span>
              {t(normal.counted ? "scores:entry.normalCounted" : "scores:entry.normalPending", { count: normal.counted })}
            </span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}


/**
 * Desempenho: cada dia (D1–D28) ou semana (S1–S4) da temporada contra o mesmo dia ou semana do
 * mês anterior — a BA reinicia a cada 28 dias.
 */
function PerformanceCard({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation(["scores", "common"]);
  const f = useFormat();
  const seasonName = useSeasonName();
  const seasonLabel = (start: string) => seasonName(vm.gameSeasonOf(start), `${f.date(start)} – ${f.date(addDays(start, 27))}`);
  // O dia do reset aparece em duas partes: 12h–22h (fecha a semana) e 22h–12h (abre a nova).
  const days: CompareRow[] = vm.days.map((d) => ({
    ...d,
    label: `D${d.cycleDay}${d.split ? ` ${t(`scores:chart.part.${d.phase}`)}` : ""}`,
    detail: `${t(`common:weekdays.${weekdayOf(d.cycleDay)}`)} ${f.date(d.date)}${d.isBai ? " · BAI" : ""}${d.split ? ` · ${t(`scores:entry.phase.${d.phase}`)}` : ""}`,
  }));
  const weeks: CompareRow[] = vm.weeks.map((w) => ({
    ...w,
    label: t("scores:compare.week", { n: w.week }),
    detail: `${f.date(w.start)}${w.partial ? ` · ${t("scores:chart.partial")}` : ""}`,
  }));
  const empty = !days.some((d) => d.current !== null || d.previous !== null);
  return (
    <Card>
      <Tabs defaultValue="days">
        <CardHeader>
          <CardTitle>{t("scores:chart.title")}</CardTitle>
          <CardDescription>{t("scores:chart.subtitle")}</CardDescription>
          <CardAction>
            <TabsList>
              <TabsTrigger value="days">{t("scores:chart.days")}</TabsTrigger>
              <TabsTrigger value="weeks">{t("scores:chart.weeks")}</TabsTrigger>
            </TabsList>
          </CardAction>
        </CardHeader>
        {/* Os gráficos ficam sempre montados (montar junto com o primeiro valor deixava o gráfico em branco). */}
        <CardContent className="relative flex flex-col gap-4">
          {vm.season && (
            <Select value={vm.season} onValueChange={vm.setSeason}>
              <SelectTrigger className="w-full sm:w-72" aria-label={t("scores:chart.season")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {vm.seasons.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t("scores:chart.seasonOption", { range: seasonLabel(s) })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {/* Total da temporada escolhida (soma das semanas), contra o mês anterior até o mesmo ponto. */}
          {vm.total.current !== null && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-energy/5 px-3 py-2">
              <span className="text-xs text-muted-foreground">{vm.season ? seasonName(vm.gameSeasonOf(vm.season), t("scores:chart.total")) : t("scores:chart.total")}</span>
              <span className="font-heading text-xl font-bold tabular-nums">{f.n(vm.total.current)}</span>
              <GrowthBadge cmp={vm.total} />
              {vm.total.previous !== null && (
                <span className="text-xs text-muted-foreground">{t("scores:compare.previousWas", { value: f.n(vm.total.previous) })}</span>
              )}
            </div>
          )}
          {empty && (
            <p className="absolute inset-x-6 top-1/3 z-10 rounded-md border border-dashed bg-card/90 p-6 text-center text-sm text-muted-foreground">
              {t("scores:chart.empty")}
            </p>
          )}
          <div className={cn("flex flex-col gap-4", empty && "pointer-events-none opacity-30")}>
            {(
              [
                ["days", days, t("scores:history.day"), t("scores:compare.growthTitle")],
                ["weeks", weeks, t("scores:compare.weekColumn"), t("scores:compare.growthTitleWeek")],
              ] as const
            ).map(([tab, rows, unit, growthTitle]) => (
              <TabsContent key={tab} value={tab} className="flex flex-col gap-4">
                <CompareArea id={tab} data={rows} />
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground">{growthTitle}</span>
                  <GrowthArea id={`${tab}-growth`} data={rows} />
                </div>
                <CompareTable rows={rows} unit={unit} />
              </TabsContent>
            ))}
          </div>
        </CardContent>
      </Tabs>
    </Card>
  );
}

/** Tudo o que foi registrado, do mais recente para o mais antigo, com a equipe do dia. */
function HistoryCard({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation(["scores", "common"]);
  const f = useFormat();
  if (!vm.history.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("scores:history.title")}</CardTitle>
        <CardDescription>{t("scores:history.subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="max-h-[32rem] overflow-auto rounded-md ring-1 ring-foreground/10">
          {/* No celular: células compactas, para a coluna de crescimento caber sem cortar. */}
          <Table className={COMPACT_TABLE}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("scores:history.day")}</TableHead>
                <TableHead>{t("scores:history.mode")}</TableHead>
                <TableHead className="text-right">{t("scores:history.points")}</TableHead>
                <TableHead className="text-right">{t("scores:history.delta")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("scores:history.team")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vm.history.map((e) => {
                const team = vm.teamOf(e.cycleDay, e.mode);
                return (
                  <TableRow key={`${e.date}-${e.mode}-${e.phase}`} className="cursor-pointer" onClick={() => vm.setDate(e.date)}>
                    <TableCell className="whitespace-nowrap">
                      <span className="font-medium sm:hidden">D{e.cycleDay}</span>
                      <span className="hidden font-medium sm:inline">{t("common:day", { number: e.cycleDay })}</span>
                      <span className="ml-1.5 hidden text-xs text-muted-foreground sm:inline">
                        {f.date(e.date)} · S{e.week}
                      </span>
                      {/* Parte antes do reset das 22h (conta na semana anterior). */}
                      {e.phase === "pre" && <span className="ml-1.5 text-[0.65rem] text-muted-foreground">{t("scores:history.preReset")}</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={MODE_VISUALS[e.mode].badge}>{e.mode}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span className="font-semibold">{f.n(e.points)}</span>
                      {e.normal !== null && (
                        <span className="block text-[0.65rem] text-muted-foreground">{t("scores:history.normal", { value: f.n(e.normal) })}</span>
                      )}
                    </TableCell>
                    {/* Contra o mesmo dia e modo do mês anterior (28 dias antes). */}
                    <TableCell className="text-right">
                      {e.delta === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <span className="inline-flex flex-col items-end gap-0.5">
                          <GrowthBadge cmp={e} />
                          <span className={cn("hidden text-xs tabular-nums sm:inline", e.delta >= 0 ? "text-gain" : "text-loss")}>
                            {f.signed(e.delta)}
                          </span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <span className="flex -space-x-1.5">
                        {team.map((m) => {
                          const ref = vm.catalog.uniformById(m.uniformId);
                          return ref ? (
                            <Avatar key={m.slot} className="size-7 ring-2 ring-card after:hidden" title={ref.agent.name}>
                              <AvatarImage
                                src={ref.uniform.portrait || undefined}
                                alt={ref.agent.name}
                                loading="lazy"
                                className="object-cover"
                              />
                              <AvatarFallback className="bg-secondary text-[0.55rem]">{ref.agent.name.slice(0, 2)}</AvatarFallback>
                            </Avatar>
                          ) : null;
                        })}
                        {!team.length && <span className="text-xs text-muted-foreground">—</span>}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

const RESET_SCOPES: ResetScoresScope[] = ["ALL", ...SCORE_MODES, "WEEKLY"];

/** Apagar as pontuações (todas ou de um modo), cada botão com confirmação, como o "Limpar equipes". */
function ResetScoresCard() {
  const { t } = useTranslation(["scores", "common"]);
  const vm = useResetScoresViewModel();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("scores:reset.title")}</CardTitle>
        <CardDescription>{t("scores:reset.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {RESET_SCOPES.map((scope) => (
          <AlertDialog key={scope}>
            <AlertDialogTrigger asChild>
              <Button variant={scope === "ALL" ? "destructive" : "outline"} size="sm" disabled={!vm.hasScores(scope)}>
                {scope === "ALL" && <Trash2Icon data-icon="inline-start" />}
                {scope === "ALL" ? t("scores:reset.all") : scope === "WEEKLY" ? t("scores:reset.weekly") : scope}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("scores:reset.title")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {scope === "ALL"
                    ? t("scores:reset.confirmAll")
                    : scope === "WEEKLY"
                      ? t("scores:reset.confirmWeekly")
                      : t("scores:reset.confirmMode", { mode: scope })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common:actions.cancel")}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => vm.reset(scope)}>
                  {t("common:actions.confirm")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ))}
      </CardContent>
    </Card>
  );
}

/** Anotar cada dia e modo ou só o total da semana (fica salvo, como as pontuações). */
function LayoutSwitch({ vm }: { vm: ScoresViewModel }) {
  const { t } = useTranslation("scores");
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col">
        <span className="text-sm font-medium">{t("layout.label")}</span>
        <span className="text-xs text-pretty text-muted-foreground">{t(`layout.hint.${vm.layout}`)}</span>
      </div>
      <ToggleGroup
        type="single"
        variant="outline"
        value={vm.layout}
        onValueChange={(v) => {
          const layout = SCORES_LAYOUTS.find((l) => l === v);
          if (layout) vm.setLayout(layout);
        }}
        aria-label={t("layout.label")}
        className="w-full shrink-0 sm:w-auto"
      >
        {SCORES_LAYOUTS.map((l) => (
          <ToggleGroupItem key={l} value={l} className="flex-1 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground sm:flex-none">
            {t(`layout.${l}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

export function ScoresView() {
  const { t } = useTranslation("scores");
  const vm = useScoresViewModel();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-heading text-3xl font-bold">
            <TrophyIcon className="size-7 text-energy" />
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <HelpHint title={t("title")} guide="scores">
          <p>{t("help.text1")}</p>
          <p>{t("help.text2")}</p>
          <p>{t("help.text3")}</p>
          <p>{t("help.text4")}</p>
          <p>{t("help.text5")}</p>
        </HelpHint>
      </div>
      <QueryState isLoading={vm.isLoading} isError={vm.isError} retry={vm.retry}>
        {vm.locked ? (
          <Locked vm={vm} />
        ) : (
          <>
            <LayoutSwitch vm={vm} />
            {vm.layout === "weekly" ? (
              <WeeklyScores vm={vm} />
            ) : (
              <>
                <SummaryCards vm={vm} />
                <EntryCard vm={vm} />
                <PerformanceCard vm={vm} />
                <HistoryCard vm={vm} />
              </>
            )}
            <ResetScoresCard />
          </>
        )}
      </QueryState>
    </div>
  );
}
