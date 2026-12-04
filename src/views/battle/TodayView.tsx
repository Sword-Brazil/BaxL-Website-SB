import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useTranslation } from "next-i18next/pages";
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon, ClipboardCopyIcon, CrownIcon, FlameIcon, InfinityIcon, ListOrderedIcon, PencilIcon, PlayIcon, RotateCwIcon, SnowflakeIcon, SparklesIcon, SwordsIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DISPLAY_SLOTS, SLOTS, type Mode } from "@/models/domain/enums";
import type { CycleDay, MetaTeam } from "@/models/domain/types";
import { pick as pickLang, teamLabel } from "@/models/rules/localize";
import { useAuthViewModel } from "@/viewmodels/useAuthViewModel";
import { useContentLang } from "@/viewmodels/useContentLang";
import { useCycleViewModel, type CycleViewModel } from "@/viewmodels/useCycleViewModel";
import { useDayMessageViewModel } from "@/viewmodels/useDayMessageViewModel";
import { useMetaUpdatesNotice } from "@/viewmodels/useMetaUpdatesNotice";
import { BuilderDialog } from "@/views/cycle/CycleView";
import { BossEffectBadge } from "@/views/shared/BossEffect";
import { QueryState } from "@/views/shared/QueryState";
import { RestrictionBadges } from "@/views/shared/RestrictionBadges";
import { FadeUp, FadeUpItem } from "@/views/shared/FadeUp";
import { CtpBadge } from "@/views/shared/CtpBadge";
import { SlotCard } from "@/views/shared/SlotCard";
import { DuoBadge, rotationHref, type StripMember } from "@/views/shared/TeamStrip";

type Vm = CycleViewModel;

/**
 * Visual de cada modo no v2: tons de acento, ícone (BAX gelo, BAL fogo, BAI infinito) e a arte do chefe
 * do modo (banners do Thanos Vibes, guardados em /assets/art) com o enquadramento do pacote.
 */
const MODE_LOOK: Record<
  Mode,
  { icon: LucideIcon; gradient: string; text: string; dot: string; chip: string; ring: string; tint: string; line: string; banner: string; bannerPos: string }
> = {
  BAX: {
    icon: SnowflakeIcon,
    gradient: "from-[#2f7bff] to-[#1d4fa8]",
    text: "text-bax",
    dot: "bg-bax",
    chip: "bg-bax/15 text-bax ring-bax/30",
    ring: "ring-bax/50",
    tint: "from-bax/16",
    line: "via-bax/70",
    banner: "/assets/art/banner-bax-frostbeast.webp",
    bannerPos: "50% 35%",
  },
  BAL: {
    icon: FlameIcon,
    gradient: "from-[#ff4d2e] to-[#a8301d]",
    text: "text-bal",
    dot: "bg-bal",
    chip: "bg-bal/15 text-bal ring-bal/30",
    ring: "ring-bal/50",
    tint: "from-bal/16",
    line: "via-bal/70",
    banner: "/assets/art/banner-bal-surtur.webp",
    bannerPos: "70% 30%",
  },
  BAI: {
    icon: InfinityIcon,
    gradient: "from-[#b23cff] to-[#74279f]",
    text: "text-bai",
    dot: "bg-bai",
    chip: "bg-bai/15 text-bai ring-bai/30",
    ring: "ring-bai/50",
    tint: "from-bai/16",
    line: "via-bai/70",
    banner: "/assets/art/banner-bai-abi.webp",
    bannerPos: "50% 45%",
  },
};

/** Ícone do modo num quadradinho tingido com a cor dele (a cor fica só no acento). */
function ModeChip({ mode, className }: { mode: Mode; className?: string }) {
  const look = MODE_LOOK[mode];
  const Icon = look.icon;
  return (
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-md ring-1 ring-inset", look.chip, className)}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

/** Arte do modo à direita, sumindo para a esquerda (máscara), atrás do texto. */
function ModeBanner({ mode, from = "38%", muted = false }: { mode: Mode; from?: string; muted?: boolean }) {
  const look = MODE_LOOK[mode];
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-y-0 right-0 -z-10 bg-cover bg-no-repeat [mask-image:linear-gradient(90deg,transparent,#000_70%)] transition-[filter,opacity] duration-300",
        muted ? "opacity-15 grayscale dark:opacity-25" : "opacity-45 dark:opacity-60",
      )}
      style={{ left: from, backgroundImage: `url(${look.banner})`, backgroundPosition: look.bannerPos }}
    />
  );
}

const MINE = "mine" as const;
type TeamTab = number | typeof MINE;

/** Modos do dia: BAX e BAL, ou só a BAI. */
const modesOf = (day: CycleDay): Mode[] => (day.isBai ? ["BAI"] : ["BAX", "BAL"]);

/** Equipe do jogador com o CTP do slot que cada personagem usa no dia. */
function mineMembers(vm: Vm, mode: Mode, day: number): StripMember[] {
  const team = vm.userTeam(mode, day);
  return team
    ? SLOTS.flatMap((slot) => {
        const p = team[slot];
        return p ? [{ slot, uniformId: p.uniformId, ctpId: vm.dayCtpIdOf(p), strikerUniformId: p.strikerUniformId ?? null }] : [];
      })
    : [];
}

function ModeHeader({ mode, updated }: { mode: Mode; updated: boolean }) {
  const { t } = useTranslation("cycle");
  const look = MODE_LOOK[mode];
  return (
    // Superfície neutra com um leve tom do modo, a arte do chefe se apagando à esquerda e uma linha fina na cor do modo.
    <div className={cn("relative isolate flex min-h-[72px] items-center gap-3 overflow-hidden bg-linear-to-r to-transparent px-4 py-3", look.tint)}>
      <ModeBanner mode={mode} from="30%" />
      <span aria-hidden className={cn("absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent to-transparent", look.line)} />
      <ModeChip mode={mode} />
      <span className="leading-none">
        <span className="block font-heading text-[1.5rem] text-foreground">{mode}</span>
        <span className="text-xs font-medium text-muted-foreground">{t(`todayView.modeShort.${mode}`)}</span>
      </span>
      {updated && (
        <Badge className={cn("ml-auto animate-pulse ring-1 ring-inset", look.chip)}>
          <SparklesIcon />
          {t("metaUpdated")}
        </Badge>
      )}
    </div>
  );
}

/** Um modo do dia: restrições, a equipe escolhida (Recomendada, Opções, Minha) e as ações. */
function ModeCard({
  vm,
  day,
  mode,
  headerDesktopOnly,
  updated,
  delay = 0,
}: {
  vm: Vm;
  day: CycleDay;
  mode: Mode;
  headerDesktopOnly: boolean;
  updated: boolean;
  /** Atraso da sequência de entrada (o segundo modo começa um pouco depois do primeiro). */
  delay?: number;
}) {
  const { t } = useTranslation(["cycle", "common"]);
  const lang = useContentLang();
  const { isAdmin } = useAuthViewModel();
  const message = useDayMessageViewModel(vm.catalog);
  const data = mode === "BAI" ? null : mode === "BAX" ? day.bax : day.bal;
  const teams: MetaTeam[] = mode === "BAI" ? (vm.bai?.metaTeams ?? []) : (data?.metaTeams ?? []);
  const mine = mineMembers(vm, mode, day.number);
  // Começa na Recomendada (ou na Minha, se o dia não tiver equipe). O card é remontado a cada dia.
  const [tab, setTab] = useState<TeamTab>(teams.length ? 0 : MINE);
  const isMine = tab === MINE;
  const team = isMine ? null : teams[tab];
  const members: StripMember[] = isMine ? mine : (team?.members ?? []);
  const effect = mode === "BAI" ? undefined : vm.cycle?.season[mode];
  const isOwned = vm.hasRoster ? vm.isOwned : undefined;

  const dealers = isMine ? [] : members.filter((m) => m.isDamageDealer).flatMap((m) => {
    const ref = vm.catalog.uniformById(m.uniformId);
    return ref ? [ref] : [];
  });
  const missing = vm.hasRoster && !isMine && members.length
    ? members.flatMap((m) => (vm.isOwned(m.uniformId) ? [] : [vm.catalog.uniformById(m.uniformId)?.agent.name ?? "?"]))
    : null;

  return (
    <section aria-label={`${mode} · ${t(`cycle:todayView.modeShort.${mode}`)}`} className="glass flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card">
      {/* No celular com BAX e BAL, o seletor de modo já faz o papel do cabeçalho. */}
      <FadeUp order={0} delay={delay} className={cn(headerDesktopOnly && "hidden lg:block")}>
        <ModeHeader mode={mode} updated={updated} />
      </FadeUp>
      <div className="flex flex-col gap-4 p-4">
        {/* Precisa / Efeito / Dobradinha. Ao trocar de dia, cada bloco surge de baixo, em ordem. */}
        <FadeUp order={1} delay={delay} className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm">
          {mode === "BAI" ? (
            <>
              <span className="text-muted-foreground">{t("cycle:todayView.allReleased")}</span>
              {vm.bai?.bosses.map((b) => (
                <Badge key={b.id} variant="villain">
                  {b.position}. {pickLang(b.name, b.nameEn, lang)}
                </Badge>
              ))}
            </>
          ) : (
            <>
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground">{t("cycle:todayView.needs")}</span>
                {data?.criteria.length ? <RestrictionBadges criteria={data.criteria} /> : <span>{t("cycle:todayView.noRestriction")}</span>}
              </span>
              {effect && (
                <span className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">{t("cycle:todayView.effect")}</span>
                  <BossEffectBadge effect={effect} season />
                </span>
              )}
            </>
          )}
          {team?.isDuo && <DuoBadge />}
        </FadeUp>

        {/* A equipe: Esquerda · Líder (maior) · Direita */}
        <ul className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] items-end gap-2">
          {DISPLAY_SLOTS.map((slot, i) => {
            const m = members.find((x) => x.slot === slot);
            const ref = m ? vm.catalog.uniformById(m.uniformId) : null;
            // A key muda com a equipe: trocar de dia ou de opção faz os cards entrarem de novo, um por vez.
            return (
              <FadeUpItem key={`${tab}-${slot}-${m?.uniformId ?? "vazio"}`} order={2 + i} delay={delay} className="min-w-0">
                <SlotCard
                  refItem={ref}
                  ctp={vm.catalog.ctpById(m?.ctpId)}
                  owned={!isMine && isOwned && m ? isOwned(m.uniformId) : undefined}
                  slotLabel={t(`common:team.slots.${slot}`)}
                  leader={slot === "SOLO"}
                  damageDealer={!isMine && !!m?.isDamageDealer}
                  striker={m?.strikerUniformId && (isMine || m.isDamageDealer) ? vm.catalog.uniformById(m.strikerUniformId) : null}
                  stunEffect={effect && ref?.uniform.effects.includes(effect) ? effect : undefined}
                  onPick={!ref ? () => vm.openBuilder(mode, day.number) : undefined}
                />
              </FadeUpItem>
            );
          })}
        </ul>

        {missing && (
          <FadeUp key={`missing-${tab}`} order={5} delay={delay}>
            <p className={cn("text-center text-sm font-semibold", missing.length ? "text-bad" : "text-ok")}>
              {missing.length ? t("cycle:todayView.missing", { names: missing.join(", ") }) : t("cycle:todayView.haveAll")}
            </p>
          </FadeUp>
        )}
        {team?.notes && <p className="flex items-start justify-center gap-1.5 text-center text-sm"><CrownIcon className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{team.notes}</p>}

        {/* Recomendada · Opção 2… · Minha */}
        <FadeUp order={6} delay={delay} role="tablist" aria-label={t("cycle:todayView.teams", { mode })} className="scrollbar-slim -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {teams.map((x, i) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === i}
              onClick={() => setTab(i)}
              className={cn(
                "h-[34px] shrink-0 rounded-md px-3.5 text-[0.82rem] font-semibold whitespace-nowrap transition-colors",
                tab === i ? "bg-foreground/10 text-foreground ring-1 ring-inset ring-foreground/15" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              {i === 0 ? t("cycle:todayView.recommended") : (teamLabel(x.label, x.labelEn, lang) ?? t("cycle:todayView.option", { n: i + 1 }))}
            </button>
          ))}
          <button
            type="button"
            role="tab"
            aria-selected={isMine}
            onClick={() => setTab(MINE)}
            className={cn(
              "h-[34px] shrink-0 rounded-md px-3.5 text-[0.82rem] font-semibold whitespace-nowrap transition-colors",
              isMine ? "bg-foreground/10 text-foreground ring-1 ring-inset ring-foreground/15" : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
            )}
          >
            {mine.length ? t("cycle:todayView.mineDone") : t("cycle:todayView.mine")}
          </button>
        </FadeUp>

        {/* Ações: rotação do causador de dano (principal), vídeo e montar a minha */}
        <FadeUp order={7} delay={delay} className="flex flex-col gap-2">
          {dealers.length > 0 && (
            <div className={cn("grid gap-2", dealers.length > 1 && "grid-cols-2")}>
              {dealers.map((ref) => (
                <Button key={ref.uniform.id} asChild size="touch" className="min-w-0">
                  <Link href={rotationHref(ref.agent.slug, ref.uniform.slug, effect, mode)}>
                    <RotateCwIcon data-icon="inline-start" />
                    <span className="truncate">
                      {dealers.length > 1 ? t("cycle:todayView.rotation", { name: ref.agent.name }) : t("cycle:todayView.seeRotation", { name: ref.agent.name })}
                    </span>
                  </Link>
                </Button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 *:flex-1">
            {team?.videoUrl && (
              <Button asChild variant="outline" size="touch">
                <a href={team.videoUrl} target="_blank" rel="noopener noreferrer">
                  <PlayIcon data-icon="inline-start" />
                  {t("common:team.video")}
                </a>
              </Button>
            )}
            <Button variant="outline" size="touch" onClick={() => vm.openBuilder(mode, day.number)}>
              <PencilIcon data-icon="inline-start" />
              {mine.length ? t("cycle:todayView.editMine") : t("cycle:todayView.buildMine")}
            </Button>
            {isAdmin && data && teams.length > 0 && mode !== "BAI" && (
              <Button variant="outline" size="touch" onClick={() => message.copy(mode, day.number, data, vm.cycle?.season ?? null)}>
                <ClipboardCopyIcon data-icon="inline-start" />
                {t("cycle:message.button")}
              </Button>
            )}
          </div>
        </FadeUp>
      </div>
    </section>
  );
}

/**
 * Ao lado do card nos dias de BAI (só um modo): a ordem de prioridade da aliança para soladores e
 * suportes, os chefes (quando cadastrados) e como funciona a BAI. Ocupa a coluna que a BAX/BAL usaria.
 */
function BaiSidePanel({ vm }: { vm: Vm }) {
  const { t } = useTranslation(["cycle", "common"]);
  const lang = useContentLang();
  const bai = vm.bai;
  // Soladores: os causadores de dano das equipes da BAI (Recomendada primeiro). A lista "solo" da
  // prioridade é a do Líder; os suportes ficam sem os que já aparecem como soladores.
  const soloers = [...new Set((bai?.metaTeams ?? []).flatMap((team) => team.members.filter((m) => m.isDamageDealer).map((m) => m.uniformId)))];
  const ctpOf = (uniformId: string) =>
    [...(bai?.priority.support ?? []), ...(bai?.priority.solo ?? [])].find((p) => p.uniformId === uniformId)?.ctpId ??
    bai?.metaTeams.flatMap((team) => team.members).find((m) => m.uniformId === uniformId)?.ctpId ??
    null;
  const ranked = (items: { rank: number; uniformId: string }[]) => [...items].sort((x, y) => x.rank - y.rank).map((p) => p.uniformId);
  const leaders = ranked(bai?.priority.solo ?? []).filter((id) => !soloers.includes(id));
  const supports = ranked(bai?.priority.support ?? []).filter((id) => !soloers.includes(id) && !leaders.includes(id));
  const lists = (
    [
      ["soloers", soloers],
      ["leaders", leaders],
      ["supports", supports],
    ] as const
  )
    .map(([role, ids]) => ({
      role,
      items: ids.flatMap((uniformId) => {
        const ref = vm.catalog.uniformById(uniformId);
        return ref ? [{ ref, ctpId: ctpOf(uniformId) }] : [];
      }),
    }))
    .filter((l) => l.items.length);
  return (
    <section aria-label={t("cycle:todayView.baiGuide")} className="glass flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card">
      <FadeUp order={0} delay={0.12}>
        <div className={cn("relative isolate flex min-h-[72px] items-center gap-3 overflow-hidden bg-linear-to-r to-transparent px-4 py-3", MODE_LOOK.BAI.tint)}>
          <span aria-hidden className={cn("absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent to-transparent", MODE_LOOK.BAI.line)} />
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-md ring-1 ring-inset", MODE_LOOK.BAI.chip)}>
            <ListOrderedIcon className="size-5" aria-hidden />
          </span>
          <span className="leading-none">
            <span className="block font-heading text-[1.5rem] text-foreground">{t("cycle:todayView.baiGuide")}</span>
            <span className="text-xs font-medium text-muted-foreground">{t("cycle:todayView.baiGuideHint")}</span>
          </span>
        </div>
      </FadeUp>
      <div className="flex flex-col gap-4 p-4">
        {lists.map(({ role, items }, li) => (
          <FadeUp key={role} order={1 + li} delay={0.12} className="flex flex-col gap-2">
            <p className="text-[0.7rem] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{t(`cycle:todayView.priority.${role}`)}</p>
            <ol className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5">
              {items.map(({ ref, ctpId }) => {
                const missing = vm.hasRoster && !vm.isOwned(ref.uniform.id);
                return (
                  <li key={ref.uniform.id} className="flex min-w-0 flex-col gap-1" title={ref.agent.name}>
                    <span className="relative block aspect-square overflow-hidden rounded-md bg-foreground/[0.03] ring-1 ring-border">
                      {ref.uniform.portrait && (
                        // eslint-disable-next-line @next/next/no-img-element -- retrato do catálogo
                        <img src={ref.uniform.portrait} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover", missing && "opacity-45 grayscale")} />
                      )}
                      {ctpId && <CtpBadge ctp={vm.catalog.ctpById(ctpId)} size="xs" className="absolute right-0.5 bottom-0.5" />}
                    </span>
                    <span className={cn("truncate text-center font-heading text-sm leading-tight", missing && "opacity-60")}>{ref.agent.name}</span>
                  </li>
                );
              })}
            </ol>
          </FadeUp>
        ))}
        {!!bai?.bosses.length && (
          <FadeUp order={4} delay={0.12} className="flex flex-col gap-2">
            <p className="text-[0.7rem] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{t("cycle:bai.bosses")}</p>
            <ol className="flex flex-col gap-2">
              {bai.bosses.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-md border border-border bg-secondary p-2">
                  {b.imagePath && (
                    // eslint-disable-next-line @next/next/no-img-element -- imagem do chefe (catálogo)
                    <img src={b.imagePath} alt="" loading="lazy" decoding="async" className="size-10 rounded-md object-cover" />
                  )}
                  <span className="min-w-0">
                    <span className="block font-heading text-base leading-tight">
                      {b.position}. {pickLang(b.name, b.nameEn, lang)}
                    </span>
                    {b.tips && <span className="block text-xs text-muted-foreground">{b.tips}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </FadeUp>
        )}
        <FadeUp order={5} delay={0.12}>
          <p className="flex items-start gap-1.5 rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
            <SwordsIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("cycle:bai.text")}
          </p>
        </FadeUp>
      </div>
    </section>
  );
}

/** Calendário dos 28 dias (painel lateral no PC): 4 semanas, bolinhas com os modos de cada dia. */
function CalendarPanel({ vm, selected, onSelect }: { vm: Vm; selected: number; onSelect: (n: number) => void }) {
  const { t } = useTranslation(["cycle", "common"]);
  const day = vm.allDays.find((d) => d.number === selected);
  const isToday = selected === vm.currentDay;
  // Rotações do dia: os causadores de dano das equipes recomendadas de cada modo.
  const rotations = day
    ? modesOf(day).flatMap((mode) => {
        const teams = mode === "BAI" ? vm.bai?.metaTeams : (mode === "BAX" ? day.bax : day.bal)?.metaTeams;
        return (teams?.[0]?.members ?? [])
          .filter((m) => m.isDamageDealer)
          .flatMap((m) => {
            const ref = vm.catalog.uniformById(m.uniformId);
            return ref ? [{ mode, ref }] : [];
          });
      })
    : [];
  return (
    <aside className="glass hidden flex-col gap-4 self-start rounded-md border border-border bg-card p-4 lg:sticky lg:top-20 lg:flex">
      <FadeUp key={selected}>
        <p className="text-[0.7rem] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{t("common:nav.battle")}</p>
        <p className="mt-1 font-heading text-[2rem] leading-none">
          {isToday ? t("cycle:today") : t("cycle:todayView.dayLabel", { n: selected })}
          {day && <span className="font-sans text-sm font-medium text-muted-foreground"> · {t(`cycle:todayView.weekdayFull.${day.weekday}`)}</span>}
        </p>
        {day && <p className="mt-1 text-sm text-muted-foreground">{t("cycle:todayView.dayOf", { day: selected, week: day.week })}</p>}
        {isToday ? (
          vm.timeToNextDay && <p className="mt-1.5 text-sm">{t("cycle:todayView.turnsIn")} <b>{vm.timeToNextDay}</b></p>
        ) : (
          vm.currentDay && (
            <button type="button" className="mt-1.5 text-sm font-semibold text-energy hover:underline" onClick={() => onSelect(vm.currentDay!)}>
              {t("cycle:todayView.backToday")}
            </button>
          )
        )}
      </FadeUp>
      <div className="grid grid-cols-7 gap-1 text-center">
        {vm.allDays.slice(0, 7).map((d) => (
          <span key={d.number} className="text-[0.65rem] font-bold text-muted-foreground lowercase">
            {t(`common:weekdays.${d.weekday}`)}
          </span>
        ))}
        {vm.allDays.map((d) => (
          <button
            key={d.number}
            type="button"
            onClick={() => onSelect(d.number)}
            aria-current={d.number === selected ? "date" : undefined}
            aria-label={`${t("common:day", { number: d.number })}${d.number === vm.currentDay ? ` · ${t("cycle:today")}` : ""}`}
            className={cn(
              "flex aspect-square flex-col items-center justify-center gap-0.5 rounded-md bg-secondary text-sm font-bold tabular-nums transition-colors hover:bg-accent",
              d.number === vm.currentDay && "ring-1 ring-energy",
              d.number === selected && "bg-energy/25 ring-2 ring-energy",
            )}
          >
            {d.number}
            <span className="flex gap-0.5">
              {modesOf(d).map((m) => (
                <span key={m} className={cn("size-1 rounded-full", MODE_LOOK[m].dot)} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-3 text-xs text-muted-foreground">
        {(["BAX", "BAL", "BAI"] as const).map((m) => (
          <span key={m} className="flex items-center gap-1">
            <span className={cn("size-2 rounded-full", MODE_LOOK[m].dot)} />
            {m}
          </span>
        ))}
      </div>
      {rotations.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[0.7rem] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{t("cycle:todayView.rotationsOfDay")}</p>
          {rotations.map(({ mode, ref }) => (
            <Link
              key={`${mode}-${ref.uniform.id}`}
              href={rotationHref(ref.agent.slug, ref.uniform.slug, mode === "BAI" ? undefined : vm.cycle?.season[mode], mode)}
              className="flex items-center gap-3 rounded-md border border-border bg-secondary p-2 transition-colors hover:bg-accent"
            >
              {ref.uniform.portrait && (
                // eslint-disable-next-line @next/next/no-img-element -- retrato do catálogo
                <img src={ref.uniform.portrait} alt="" className="size-10 rounded-md object-cover" loading="lazy" decoding="async" />
              )}
              <span className="min-w-0 flex-1">
                <Badge variant={mode === "BAX" ? "bax" : mode === "BAL" ? "bal" : "bai"} className="h-4 px-1.5 text-[0.6rem]">
                  {mode}
                </Badge>
                <span className="block truncate font-heading text-lg leading-tight">{ref.agent.name}</span>
              </span>
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full ring-1 ring-inset", MODE_LOOK[mode].chip)}>
                <PlayIcon className="size-3.5 fill-current" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      )}
      <Button asChild variant="outline" size="touch">
        <Link href="/ciclo">
          <CalendarDaysIcon data-icon="inline-start" />
          {t("cycle:todayView.fullCycle")}
        </Link>
      </Button>
    </aside>
  );
}

/**
 * Seleção do dia no celular, dentro da tela (não fica presa embaixo): setas para o dia anterior e o
 * próximo, a linha "Hoje · quarta · vira em…" e uma faixa leve com os 28 dias. O dia escolhido ganha
 * uma pílula que desliza até ele; hoje e BAI têm pontinhos de cor.
 */
function DayPicker({ vm, selected, onSelect }: { vm: Vm; selected: number; onSelect: (n: number) => void }) {
  const { t } = useTranslation(["cycle", "common"]);
  const day = vm.allDays.find((d) => d.number === selected);
  const isToday = selected === vm.currentDay;
  const total = vm.allDays.length;
  const stripRef = useRef<HTMLOListElement>(null);
  // Centraliza o dia escolhido rolando só a faixa (scrollIntoView rolaria a página também).
  useEffect(() => {
    const strip = stripRef.current;
    const el = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (!strip || !el) return;
    strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [selected]);
  const step = (delta: number) => onSelect(((selected - 1 + delta + total) % total) + 1);
  const arrow = "flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground active:scale-95";

  return (
    <div className="flex flex-col gap-2 lg:hidden">
      <div className="flex items-center gap-1">
        <button type="button" className={arrow} onClick={() => step(-1)} aria-label={t("cycle:todayView.prevDay")}>
          <ChevronLeftIcon className="size-5" />
        </button>
        <div className="min-w-0 flex-1 text-center leading-tight">
          <p className="truncate text-sm">
            <b className="font-heading text-lg">{isToday ? t("cycle:today") : t("cycle:todayView.dayLabel", { n: selected })}</b>
            {day && <span className="text-muted-foreground"> · {t(`cycle:todayView.weekdayFull.${day.weekday}`)}</span>}
          </p>
          {isToday ? (
            vm.timeToNextDay && (
              <p className="text-xs text-muted-foreground">
                {t("cycle:todayView.turnsIn")} <b className="font-semibold text-foreground">{vm.timeToNextDay}</b>
              </p>
            )
          ) : (
            vm.currentDay && (
              <button type="button" className="text-xs font-semibold text-energy" onClick={() => onSelect(vm.currentDay!)}>
                {t("cycle:todayView.backToday")}
              </button>
            )
          )}
        </div>
        <button type="button" className={arrow} onClick={() => step(1)} aria-label={t("cycle:todayView.nextDay")}>
          <ChevronRightIcon className="size-5" />
        </button>
      </div>

      <div className="flex items-center gap-1">
        <Link href="/ciclo" aria-label={t("cycle:todayView.fullCycle")} className={arrow}>
          <CalendarDaysIcon className="size-[18px]" />
        </Link>
        <ol
          ref={stripRef}
          aria-label={t("cycle:cycleDays")}
          className="flex min-w-0 flex-1 snap-x gap-0.5 overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(90deg,transparent,#000_20px,#000_calc(100%-20px),transparent)] [&::-webkit-scrollbar]:hidden"
        >
          {vm.allDays.map((d) => {
            const on = d.number === selected;
            const today = d.number === vm.currentDay;
            return (
              <li key={d.number} className="snap-center">
                <button
                  type="button"
                  onClick={() => onSelect(d.number)}
                  aria-current={on ? "date" : undefined}
                  aria-label={`${t("common:day", { number: d.number })}${today ? ` · ${t("cycle:today")}` : ""}${d.isBai ? " · BAI" : ""}`}
                  className="relative flex h-[52px] w-10 flex-col items-center justify-center gap-0.5 rounded-md leading-none"
                >
                  {/* Pílula do dia escolhido: desliza de um dia para o outro. */}
                  {on && (
                    <motion.span
                      layoutId="day-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-md bg-foreground"
                    />
                  )}
                  <span className={cn("relative font-heading text-lg", on ? "text-background" : today ? "text-energy" : "text-foreground/85")}>{d.number}</span>
                  <span className={cn("relative text-[0.6rem] lowercase", on ? "text-background/70" : "text-muted-foreground")}>
                    {today ? t("cycle:todayView.todayShort") : t(`common:weekdays.${d.weekday}`)}
                  </span>
                  {/* Pontinho abaixo do texto: hoje (azul) ou BAI (rosa). O espaço existe em todos os dias, para alinhar. */}
                  <span
                    aria-hidden
                    className={cn("relative mt-0.5 size-1 rounded-full", (today || d.isBai) && !on ? (today ? "bg-energy" : "bg-bai") : "bg-transparent")}
                  />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** Botões BAX/BAL do celular (um modo por vez): o selecionado ganha o tom e o contorno da cor do modo. */
function ModeToggle({ modes, value, onChange }: { modes: Mode[]; value: Mode; onChange: (m: Mode) => void }) {
  const { t } = useTranslation("cycle");
  return (
    <div role="tablist" aria-label={t("todayView.modeLabel")} className="grid auto-cols-fr grid-flow-col gap-2 lg:hidden">
      {modes.map((m) => {
        const look = MODE_LOOK[m];
        const on = m === value;
        return (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(m)}
            className={cn(
              "relative isolate flex min-h-[64px] items-center gap-2 overflow-hidden rounded-md bg-card px-2.5 text-left ring-1 transition-[box-shadow,background-color] duration-200 active:scale-[0.98]",
              on ? cn("bg-linear-to-r to-transparent", look.tint, look.ring) : "ring-border",
            )}
          >
            <ModeBanner mode={m} from="35%" muted={!on} />
            <ModeChip mode={m} className={cn("size-8 [&_svg]:size-4", !on && "bg-secondary text-muted-foreground ring-border")} />
            <span className="min-w-0 leading-none">
              <span className={cn("block font-heading text-[1.45rem]", on ? "text-foreground" : "text-muted-foreground")}>{m}</span>
              <span className="block truncate text-xs font-medium text-muted-foreground">{t(`todayView.modeShort.${m}`)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** BA › Hoje: um dia por vez. No celular, o seletor de dia no topo e um modo por vez; no PC, os dois lado a lado e o calendário ao lado. */
export function TodayView() {
  const { t } = useTranslation(["cycle", "common"]);
  const vm = useCycleViewModel();
  const updated = useMetaUpdatesNotice(vm.cycle);
  const [picked, setPicked] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("BAX");

  // Link antigo (/#dia-N) abre o dia N. A âncora só existe no navegador: no servidor (e na
  // hidratação) vale "", senão o texto do dia diverge e o React refaz a tela.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const hashDay = /^#dia-(\d{1,2})$/.exec(hash)?.[1];
  const selected = picked ?? (hashDay ? Number(hashDay) : null) ?? vm.currentDay ?? 1;
  const day = useMemo(() => vm.allDays.find((d) => d.number === selected) ?? null, [vm.allDays, selected]);
  const modes = day ? modesOf(day) : [];
  const shownMode = modes.includes(mode) ? mode : (modes[0] ?? "BAX");
  const isUpdated = (m: Mode) => updated.has(m === "BAI" ? "BAI" : `${m} ${selected}`);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">
        {selected === vm.currentDay ? t("cycle:today") : t("cycle:todayView.dayLabel", { n: selected })}
      </h1>
      <QueryState
        isLoading={vm.isLoading}
        isError={vm.isError}
        retry={vm.retry}
        skeleton={
          <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
            <Skeleton className="hidden h-[32rem] lg:block" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-[32rem]" />
              <Skeleton className="hidden h-[32rem] md:block" />
            </div>
          </div>
        }
      >
        {day && (
          <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <CalendarPanel vm={vm} selected={selected} onSelect={setPicked} />
            <div className="flex min-w-0 flex-col gap-4">
              <DayPicker vm={vm} selected={selected} onSelect={setPicked} />
              {modes.length > 1 && <ModeToggle modes={modes} value={shownMode} onChange={setMode} />}
              {!vm.hasRoster && (
                <p className="text-center text-sm text-muted-foreground">
                  <Link href="/meu-elenco" className="font-semibold text-foreground underline underline-offset-4">
                    {t("cycle:todayView.rosterLink")}
                  </Link>{" "}
                  {t("cycle:todayView.rosterHint")}
                </p>
              )}
              {/* Dois colunas no PC: BAX e BAL, ou (BAI) o card no tamanho de um card de BAX/BAL e a prioridade ao lado. */}
              <div className="grid gap-4 lg:grid-cols-2">
                {modes.map((m) => (
                  // No celular, trocar de modo remonta o card (a key muda) e a sequência de entrada roda de novo.
                  <div key={`${m}-${m === shownMode}`} className={cn("min-w-0", m !== shownMode && "hidden lg:block")}>
                    <ModeCard key={`${day.number}-${m}`} vm={vm} day={day} mode={m} headerDesktopOnly={modes.length > 1} updated={isUpdated(m)} delay={modes.indexOf(m) * 0.12} />
                  </div>
                ))}
                {day.isBai && <BaiSidePanel vm={vm} />}
              </div>
            </div>
          </div>
        )}
      </QueryState>
      <BuilderDialog vm={vm} />
    </div>
  );
}
