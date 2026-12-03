import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "next-i18next/pages";
import { CalendarClockIcon, ChevronDownIcon, ClipboardCopyIcon, FileDownIcon, InfinityIcon, PencilIcon, PlusIcon, SparklesIcon, SwordsIcon, TimerResetIcon, Trash2Icon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SLOTS, type BossEffect, type DayMode, type Mode } from "@/models/domain/enums";
import type { CycleDay, CycleModeDay, MetaTeam } from "@/models/domain/types";
import type { UserTeam } from "@/models/schemas/selections";
import { pick, teamLabel } from "@/models/rules/localize";
import { useContentLang } from "@/viewmodels/useContentLang";
import { useCycleViewModel, type CycleViewModel, type WeekFilter } from "@/viewmodels/useCycleViewModel";
import { useAuthViewModel } from "@/viewmodels/useAuthViewModel";
import { useDayMessageViewModel } from "@/viewmodels/useDayMessageViewModel";
import { useMetaUpdatesNotice } from "@/viewmodels/useMetaUpdatesNotice";
import { useTeamsExportViewModel } from "@/viewmodels/useTeamsExportViewModel";
import { HelpHint } from "@/views/layout/HelpHint";
import { TeamStrip as SharedTeamStrip, type StripMember, type TeamTone } from "@/views/shared/TeamStrip";
import { QueryState } from "@/views/shared/QueryState";
import { MODE_VISUALS } from "@/views/shared/modeVisuals";
import { ResetTeamsOptions } from "@/views/shared/ResetTeamsOptions";
import { BossEffectBadge } from "@/views/shared/BossEffect";
import { RestrictionBadges } from "@/views/shared/RestrictionBadges";
import { ScrollToTopButton } from "@/views/shared/ScrollToTopButton";
import { TeamBuilderPanel } from "./TeamBuilderPanel";

type Vm = CycleViewModel;

/** Faixa de equipe ligada ao ViewModel da tela central. */
function TeamStrip(props: {
  label: string;
  tone: TeamTone;
  team: StripMember[];
  vm: Vm;
  effect?: BossEffect;
  mode?: Mode;
  videoUrl?: string | null;
  duo?: boolean;
}) {
  const { vm } = props;
  return (
    <SharedTeamStrip
      label={props.label}
      tone={props.tone}
      members={props.team}
      catalog={vm.catalog}
      isOwned={vm.hasRoster ? vm.isOwned : undefined}
      effect={props.effect}
      mode={props.mode}
      videoUrl={props.videoUrl}
      duo={props.duo}
    />
  );
}

function teamMembers(team: MetaTeam) {
  return team.members;
}

/** Equipe do jogador na faixa, com o CTP do slot (1 ou 2) que cada personagem usa no dia. */
function userMembers(team: UserTeam | null, vm: Vm) {
  return team
    ? SLOTS.flatMap((slot) => {
        const pick = team[slot];
        return pick
          ? [{ slot, uniformId: pick.uniformId, ctpId: vm.dayCtpIdOf(pick), strikerUniformId: pick.strikerUniformId ?? null }]
          : [];
      })
    : [];
}

/** A equipe do jogador é uma dobradinha do dia: os mesmos personagens de uma equipe marcada como dobradinha. */
function isDuoOfDay(mine: { uniformId: string }[], teams: MetaTeam[]) {
  const ids = new Set(mine.map((m) => m.uniformId));
  return (
    ids.size > 0 &&
    teams.some((t) => t.isDuo && t.members.length === ids.size && t.members.every((m) => ids.has(m.uniformId)))
  );
}

/** Coluna de um modo (BAX ou BAL) dentro de um dia. */
/** Selo de Meta alterada desde a última visita (mesmo estilo do selo "Hoje"). */
function MetaUpdatedBadge({ short = false, className }: { short?: boolean; className?: string }) {
  const { t } = useTranslation("cycle");
  return (
    <Badge className={cn("animate-pulse bg-spark text-primary-foreground", className)}>
      <SparklesIcon />
      {short ? t("metaUpdatedShort") : t("metaUpdated")}
    </Badge>
  );
}

function ModePanel({
  mode,
  day,
  data,
  vm,
  updated,
}: {
  mode: DayMode;
  day: number;
  data: CycleModeDay | null;
  vm: Vm;
  updated: boolean;
}) {
  const { t } = useTranslation(["cycle", "common"]);
  const lang = useContentLang();
  const [meta, ...alts] = data?.metaTeams ?? [];
  const mine = userMembers(vm.userTeam(mode, day), vm);
  const look = MODE_VISUALS[mode];
  const effect = vm.cycle?.season[mode];
  const message = useDayMessageViewModel(vm.catalog);
  // Mensagem do dia para o grupo: só administradores copiam.
  const { isAdmin } = useAuthViewModel();
  return (
    // Faixa e fundo na cor do modo (BAX azul, BAL laranja), como no jogo.
    <div className={cn("flex min-w-0 flex-col gap-2 border-t-2 p-3", look.accentBar, look.tint)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <Badge variant={look.badge} className="h-6 px-2.5 font-heading text-sm">
            {mode}
          </Badge>
          {updated && <MetaUpdatedBadge short />}
        </span>
        <span className="flex flex-wrap items-center gap-1">
          {effect && <BossEffectBadge effect={effect} season />}
          <RestrictionBadges criteria={data?.criteria ?? []} />
        </span>
      </div>
      {meta ? (
        <TeamStrip label={t("cycle:meta")} tone="meta" team={teamMembers(meta)} vm={vm} effect={effect} mode={mode} videoUrl={meta.videoUrl} duo={meta.isDuo} />
      ) : (
        <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">{t("cycle:noTeam")}</p>
      )}
      {alts.map((alt) => (
        <TeamStrip key={alt.id} label={teamLabel(alt.label, alt.labelEn, lang) ?? t("cycle:alternative")} tone="alt" team={teamMembers(alt)} vm={vm} effect={effect} mode={mode} videoUrl={alt.videoUrl} duo={alt.isDuo} />
      ))}
      {mine.length > 0 && (
        <TeamStrip label={t("cycle:mine")} tone="mine" team={mine} vm={vm} effect={effect} duo={isDuoOfDay(mine, data?.metaTeams ?? [])} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={mine.length ? "ghost" : "outline"} size="sm" onClick={() => vm.openBuilder(mode, day)}>
          {mine.length ? <PencilIcon data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
          {mine.length ? t("cycle:edit") : t("cycle:build")}
        </Button>
        {isAdmin && meta && data && (
          <Button variant="ghost" size="sm" onClick={() => message.copy(mode, day, data, vm.cycle?.season ?? null)}>
            <ClipboardCopyIcon data-icon="inline-start" />
            {t("cycle:message.button")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Dia de BAI: ocupa a linha inteira (não há BAX nem BAL). */
function BaiPanel({ day, vm }: { day: number; vm: Vm }) {
  const { t } = useTranslation(["cycle", "common"]);
  const lang = useContentLang();
  const [meta, ...alts] = vm.bai?.metaTeams ?? [];
  const mine = userMembers(vm.userTeam("BAI", day), vm);
  return (
    <div className={cn("flex flex-col gap-3 border-t-2 p-3", MODE_VISUALS.BAI.accentBar, MODE_VISUALS.BAI.tint)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-heading text-lg font-bold text-bai">
            <InfinityIcon className="size-5 shrink-0" />
            {t("cycle:bai.title")}
          </p>
          <p className="text-xs text-muted-foreground">{t("cycle:bai.text")}</p>
        </div>
        {!!vm.bai?.bosses.length && (
          <div className="flex flex-wrap items-center gap-1">
            <SwordsIcon className="size-4 text-villain" aria-label={t("cycle:bai.bosses")} />
            {vm.bai.bosses.map((b) => (
              <Badge key={b.id} variant="villain">
                {b.position}. {pick(b.name, b.nameEn, lang)}
              </Badge>
            ))}
          </div>
        )}
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {meta ? (
          <TeamStrip label={t("cycle:meta")} tone="meta" team={teamMembers(meta)} vm={vm} mode="BAI" videoUrl={meta.videoUrl} duo={meta.isDuo} />
        ) : (
          <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">{t("cycle:noTeam")}</p>
        )}
        {alts.map((alt) => (
          <TeamStrip key={alt.id} label={teamLabel(alt.label, alt.labelEn, lang) ?? t("cycle:alternative")} tone="alt" team={teamMembers(alt)} vm={vm} mode="BAI" videoUrl={alt.videoUrl} duo={alt.isDuo} />
        ))}
        {mine.length > 0 && <TeamStrip label={t("cycle:mine")} tone="mine" team={mine} vm={vm} duo={isDuoOfDay(mine, vm.bai?.metaTeams ?? [])} />}
      </div>
      <Button variant={mine.length ? "ghost" : "outline"} size="sm" className="self-start" onClick={() => vm.openBuilder("BAI", day)}>
        {mine.length ? <PencilIcon data-icon="inline-start" /> : <PlusIcon data-icon="inline-start" />}
        {mine.length ? t("cycle:edit") : t("cycle:build")}
      </Button>
    </div>
  );
}

/** Altura reservada para um dia ainda não montado (a diferença é compensada na rolagem). */
const PENDING_DAY_HEIGHT = 360;
/** Dias montados de cara (os mais próximos de hoje); os outros entram um a um, em sequência. */
const FIRST_DAYS = 3;

/**
 * Os 28 dias têm milhares de elementos e imagens: montar tudo de uma vez travava a tela por segundos
 * (pior no celular). A ordem de montagem começa pelo dia de hoje (ou o #dia-N do link); os próximos
 * dias vêm um pouco antes dos anteriores. Sem o dia de referência ainda, nada tem ordem (Infinity).
 */
function useDayRanks(days: CycleDay[], focus: number | null) {
  return useMemo(() => {
    if (focus == null) return new Map<number, number>();
    const dist = (n: number) => (n >= focus ? n - focus : (focus - n) * 1.5);
    return new Map([...days].sort((a, b) => dist(a.number) - dist(b.number)).map((d, i) => [d.number, i]));
  }, [days, focus]);
}

/**
 * Quantos dias (pela ordem) já podem ser montados. Cada dia, ao aparecer, libera o seguinte numa
 * nova tarefa: entre um e outro o navegador pinta a tela e responde ao toque. Só os dias que mudam de
 * "espera" para "pronto" são redesenhados.
 */
function createDayRelease() {
  let released = FIRST_DAYS;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get: () => released,
    /** O dia `rank` apareceu: libera o próximo (repetir a chamada não libera dois). */
    mounted(rank: number) {
      window.setTimeout(() => {
        if (rank + 2 <= released) return;
        released = rank + 2;
        listeners.forEach((l) => l());
      }, 0);
    },
  };
}
type DayRelease = ReturnType<typeof createDayRelease>;

/** Conteúdo de um dia: um bloco reservado até chegar a sua vez. */
function DeferredDayBody({ rank, release, children }: { rank: number; release: DayRelease; children: ReactNode }) {
  const ready = useSyncExternalStore(release.subscribe, () => rank < release.get(), () => false);
  if (!ready) {
    return (
      <div aria-busy className="p-3" style={{ height: PENDING_DAY_HEIGHT }}>
        <Skeleton className="size-full" />
      </div>
    );
  }
  return (
    <MountedDayBody onMounted={() => release.mounted(rank)}>{children}</MountedDayBody>
  );
}

/**
 * Se o dia entrar acima da tela, a rolagem é corrigida pela diferença de altura, para o que a pessoa
 * está vendo não pular (uma vez só, mesmo com o efeito rodando em dobro no modo de desenvolvimento).
 */
function MountedDayBody({ onMounted, children }: { onMounted: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const corrected = useRef(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || corrected.current) return;
    corrected.current = true;
    if (el.getBoundingClientRect().bottom <= 0) window.scrollBy(0, el.offsetHeight - PENDING_DAY_HEIGHT);
  }, []);
  // Só na montagem: o próximo dia é liberado uma vez.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(onMounted, []);
  return <div ref={ref}>{children}</div>;
}

function DayRow({ day, vm, updated, rank, release }: { day: CycleDay; vm: Vm; updated: ReadonlySet<string>; rank: number; release: DayRelease }) {
  const { t } = useTranslation(["cycle", "common"]);
  const isToday = vm.currentDay === day.number;
  const isUpdated = (mode: string) => updated.has(day.isBai ? "BAI" : `${mode} ${day.number}`);
  const anyUpdated = day.isBai ? isUpdated("BAI") : isUpdated("BAX") || isUpdated("BAL");
  return (
    <section
      id={`dia-${day.number}`}
      aria-label={t("common:day", { number: day.number })}
      className={cn(
        // overflow-clip (e não hidden): hidden cria um contêiner de rolagem e o navegador ignora o scroll-mt.
        "scroll-mt-20 overflow-clip rounded-xl md:scroll-mt-32 bg-card ring-1 ring-foreground/10",
        day.isBai && "bg-linear-to-r from-card via-bai/8 to-card ring-bai/30",
        // Depois da BAI: o destaque de "Hoje" vale mesmo num dia de BAI.
        isToday && "energy-glow ring-2 ring-energy",
      )}
    >
      <header className={cn("flex items-center gap-3 border-b px-3 py-2", isToday ? "bg-energy/10" : "bg-muted/40")}>
        <span className="font-heading text-2xl leading-none font-bold tabular-nums">{String(day.number).padStart(2, "0")}</span>
        <span className="font-heading text-sm tracking-widest text-muted-foreground uppercase">
          {t(`common:weekdays.${day.weekday}`)}
        </span>
        {day.isBai && <Badge variant="bai">BAI</Badge>}
        {anyUpdated && <MetaUpdatedBadge className="ml-auto" />}
        {isToday && (
          <Badge className={cn("animate-pulse bg-energy text-primary-foreground", !anyUpdated && "ml-auto")}>
            <CalendarClockIcon />
            {t("cycle:today")}
          </Badge>
        )}
      </header>
      {isToday && vm.clock && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-energy px-3 py-1.5 font-heading text-xs tracking-wider text-primary-foreground uppercase">
          <span className="flex items-center gap-1.5">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary-foreground opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-primary-foreground" />
            </span>
            {t("cycle:youAreHere")}
          </span>
          <span className="normal-case opacity-90">{t("cycle:endsIn", { time: vm.timeToNextDay })}</span>
        </div>
      )}
      <DeferredDayBody rank={rank} release={release}>
        {day.isBai ? (
          <BaiPanel day={day.number} vm={vm} />
        ) : (
          <div className="grid divide-y *:min-w-0 md:grid-cols-2 md:divide-x md:divide-y-0">
            <ModePanel mode="BAX" day={day.number} data={day.bax} vm={vm} updated={isUpdated("BAX")} />
            <ModePanel mode="BAL" day={day.number} data={day.bal} vm={vm} updated={isUpdated("BAL")} />
          </div>
        )}
      </DeferredDayBody>
    </section>
  );
}

export function BuilderDialog({ vm }: { vm: Vm }) {
  const { t } = useTranslation(["cycle", "days"]);
  const b = vm.builder;
  const day = b ? vm.allDays.find((d) => d.number === b.day) : null;
  const data = b && day ? (b.mode === "BAI" ? null : day[b.mode === "BAX" ? "bax" : "bal"]) : null;
  const metaTeams = b?.mode === "BAI" ? (vm.bai?.metaTeams ?? []) : (data?.metaTeams ?? []);
  const priority = b?.mode === "BAI" ? vm.bai?.priority : data?.priority;
  return (
    <Dialog open={!!b} onOpenChange={(open) => !open && vm.closeBuilder()}>
      {/* Celular: tela cheia. Notebook/PC: até 72rem, com rolagem interna. */}
      <DialogContent className="top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:top-1/2 sm:left-1/2 sm:h-[min(92dvh,60rem)] sm:w-[calc(100vw-3rem)] sm:max-w-6xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
        <DialogHeader className="shrink-0 gap-1 border-b border-energy/15 px-4 py-3 pr-12 text-left sm:px-6">
          <DialogTitle className="flex items-center gap-2 font-heading text-lg sm:text-xl">
            {b && (
              <Badge variant={MODE_VISUALS[b.mode].badge} className="font-heading">
                {b.mode}
              </Badge>
            )}
            {b ? t("cycle:builderTitle", { mode: b.mode, day: b.day }) : ""}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">{t("days:myTeam.subtitle")}</DialogDescription>
          {data && <RestrictionBadges criteria={data.criteria} />}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 sm:px-6 sm:pt-6 lg:pb-6">
          {b && (
            <TeamBuilderPanel
              teamKey={vm.teamKeyOf(b.mode, b.day)}
              criteria={data?.criteria ?? []}
              metaTeams={metaTeams}
              priority={priority ?? { solo: [], support: [] }}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Faixa com os 28 dias do ciclo: o dia atual destacado; tocar leva até o dia. */
function DayStrip({ vm }: { vm: Vm }) {
  const { t } = useTranslation(["cycle", "common"]);
  return (
    <nav aria-label={t("cycle:cycleDays")} className="scrollbar-slim overflow-x-auto pb-1">
      <ol className="flex min-w-max gap-1">
        {vm.allDays.map((d) => {
          const isToday = vm.currentDay === d.number;
          const isPast = vm.currentDay !== null && d.number < vm.currentDay;
          return (
            <li key={d.number}>
              <button
                type="button"
                onClick={() => vm.goToDay(d.number)}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${t("common:day", { number: d.number })} · ${t(`common:weekdays.${d.weekday}`)}${d.isBai ? " · BAI" : ""}${isToday ? ` · ${t("cycle:today")}` : ""}`}
                className={cn(
                  "flex h-11 w-9 flex-col items-center justify-center rounded-md border text-xs leading-none transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  d.number % 7 === 1 && d.number > 1 && "ml-2",
                  d.isBai ? "border-bai/50 bg-bai/10 text-bai" : "border-border bg-card",
                  isPast && !isToday && "opacity-50",
                  isToday && "scale-110 border-energy bg-energy font-bold text-primary-foreground shadow-[0_0_14px_-2px_var(--glow)]",
                )}
              >
                <span className="font-heading text-sm tabular-nums">{d.number}</span>
                <span className="text-[0.55rem] uppercase opacity-80">{d.isBai ? "BAI" : t(`common:weekdays.${d.weekday}`)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function CycleView() {
  const { t } = useTranslation(["cycle", "common", "days"]);
  const vm = useCycleViewModel();
  const exporter = useTeamsExportViewModel(vm);
  const updated = useMetaUpdatesNotice(vm.cycle);
  // Dia do link (#dia-N) ou hoje: é por ele que a montagem começa.
  const [linkedDay] = useState(() => {
    if (typeof window === "undefined") return null;
    const m = /^#dia-(\d+)$/.exec(window.location.hash);
    return m ? Number(m[1]) : null;
  });
  // Sem o relógio (falhou ou demorou), começa pelo primeiro dia depois de um instante.
  const [clockTimedOut, setClockTimedOut] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setClockTimedOut(true), 1500);
    return () => window.clearTimeout(id);
  }, []);
  const focus = linkedDay ?? vm.currentDay ?? (clockTimedOut ? (vm.days[0]?.number ?? null) : null);
  const ranks = useDayRanks(vm.days, focus);
  const [release] = useState(createDayRelease);
  // A correção da rolagem ao montar os dias fica com MountedDayBody: sem a ancoragem automática do
  // navegador (que já existe no Chrome e corrigiria em dobro; no Safari não existe).
  useEffect(() => {
    const root = document.documentElement;
    root.style.overflowAnchor = "none";
    return () => {
      root.style.overflowAnchor = "";
    };
  }, []);
  const resetNotice = vm.clock?.isResetDay ? (vm.clock.beforeWeeklyReset ? "before" : "after") : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-3xl font-bold">{t("cycle:title")}</h1>
          <p className="text-sm text-muted-foreground">{t("cycle:subtitle")}</p>
        </div>
        <div className="flex items-center gap-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm">
                <Trash2Icon data-icon="inline-start" />
                {t("common:resetTeams.button")}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="flex w-80 flex-col gap-3">
              <PopoverHeader>
                <PopoverTitle>{t("common:resetTeams.title")}</PopoverTitle>
                <PopoverDescription>{t("common:resetTeams.text")}</PopoverDescription>
              </PopoverHeader>
              <ResetTeamsOptions />
            </PopoverContent>
          </Popover>
          <HelpHint title={t("cycle:legend.title")} guide="cycle">
            <p>{t("cycle:legend.owned")}</p>
            <p>{t("cycle:legend.dim")}</p>
            <p>{t("cycle:legend.ctp")}</p>
            <p>{t("cycle:legend.hero")}</p>
            <p>{t("cycle:legend.reset")}</p>
          </HelpHint>
        </div>
      </div>

      <DayStrip vm={vm} />

      <div className="z-30 -mx-4 flex md:sticky md:top-16 flex-wrap items-center gap-2 border-b border-energy/10 bg-background/95 px-4 py-2">
        {vm.clock ? (
          <Button variant="energy" size="sm" onClick={vm.goToday}>
            <CalendarClockIcon data-icon="inline-start" />
            {t("cycle:today")}: {t("cycle:todayLine", { day: vm.clock.cycleDay, weekday: t(`common:weekdays.${vm.clock.weekday}`), week: vm.clock.weekIndex + 1 })}
          </Button>
        ) : (
          <Skeleton className="h-7 w-48" />
        )}
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          value={String(vm.week)}
          onValueChange={(v) => v && vm.setWeek((v === "all" ? "all" : Number(v)) as WeekFilter)}
          aria-label={t("cycle:weeks")}
          className="flex-wrap"
        >
          <ToggleGroupItem value="all">{t("cycle:all")}</ToggleGroupItem>
          {[1, 2, 3, 4].map((n) => (
            <ToggleGroupItem key={n} value={String(n)} aria-label={t("cycle:week", { n })}>
              S{n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {/* Exportar: só o ícone; o menu escolhe entre a tabela completa e só as minhas equipes. */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto"
              disabled={!exporter.canExport}
              aria-label={t("cycle:export.button")}
              title={t("cycle:export.button")}
            >
              <FileDownIcon />
              <ChevronDownIcon className="opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{t("cycle:export.button")}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => exporter.exportHtml("all")}>{t("cycle:export.all")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exporter.exportHtml("meta")}>{t("cycle:export.meta")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => exporter.exportHtml("mine")}>{t("cycle:export.mine")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {resetNotice && (
        <Alert className="border-spark/40 bg-spark/10">
          <TimerResetIcon className="text-spark" />
          <AlertDescription>{resetNotice === "before" ? t("days:today.resetBefore") : t("days:today.resetAfter")}</AlertDescription>
        </Alert>
      )}

      <QueryState
        isLoading={vm.isLoading}
        isError={vm.isError}
        retry={vm.retry}
        skeleton={
          <div className="flex flex-col gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          {vm.days.map((day) => (
            <DayRow key={day.number} day={day} vm={vm} updated={updated} rank={ranks.get(day.number) ?? Infinity} release={release} />
          ))}
        </div>
      </QueryState>

      <BuilderDialog vm={vm} />
      <ScrollToTopButton />
    </div>
  );
}
