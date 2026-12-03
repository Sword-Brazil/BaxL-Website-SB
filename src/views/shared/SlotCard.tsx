import Link from "next/link";
import { useTranslation } from "next-i18next/pages";
import { CheckIcon, PlusIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BossEffect } from "@/models/domain/enums";
import type { Ctp } from "@/models/domain/types";
import type { UniformRef } from "@/viewmodels/useCatalogViewModel";
import { BossEffectIcon } from "./BossEffect";
import { CtpBadge } from "./CtpBadge";
import { Hint } from "./Hint";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** Faixa da posição no pé do cartão: azul nas laterais, dourada no líder (design system v2). */
function PositionBar({ label, leader }: { label: string; leader?: boolean }) {
  return (
    <span
      className={cn(
        "block truncate px-1 py-1.5 text-[0.7rem] font-extrabold tracking-[0.06em] uppercase",
        leader
          ? "bg-gold text-gold-ink dark:bg-linear-to-b dark:from-[#ffe08a] dark:to-gold"
          : "bg-[#dbe8fa] text-[#13335c] dark:bg-linear-to-b dark:from-[#24406bcc] dark:to-[#1a3052cc] dark:text-[#cfe6ff]",
      )}
    >
      {label}
    </span>
  );
}

const cardClass = (leader?: boolean) =>
  cn(
    "group/slot relative flex w-full min-w-0 flex-col overflow-hidden rounded-md border text-center shadow-[var(--glass-hi),var(--shadow-card)] transition-transform duration-200 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2",
    leader
      ? "border-gold bg-card shadow-[0_0_0_1px_var(--gold),0_10px_26px_-12px_color-mix(in_srgb,var(--gold)_60%,transparent),var(--glass-hi)]"
      : "border-border bg-card",
  );

/**
 * Personagem de uma equipe no estilo do design system v2: retrato quadrado (sem cortar), Striker
 * na foto redonda, "Dano" no causador de dano, CTP no canto, ✓ quando a pessoa tem, nome em
 * Big Shoulders e a posição numa faixa no pé (Esquerda · Líder · Direita).
 */
export function SlotCard({
  refItem,
  ctp,
  owned,
  slotLabel,
  leader,
  damageDealer,
  striker,
  stunEffect,
  href,
  onPick,
}: {
  refItem: UniformRef | null;
  ctp: Ctp | null;
  /** undefined = não indicar posse. */
  owned?: boolean;
  slotLabel: string;
  leader?: boolean;
  damageDealer?: boolean;
  striker?: UniformRef | null;
  stunEffect?: BossEffect;
  /** O cartão inteiro leva às rotações (causador de dano da Meta). */
  href?: string;
  /** Vaga vazia clicável ("Escolher"): abre a montagem. */
  onPick?: () => void;
}) {
  const { t } = useTranslation(["common", "cycle"]);
  if (!refItem) {
    const body = (
      <>
        <span className="flex aspect-square items-center justify-center bg-deep/50 text-muted-foreground">
          <PlusIcon className="size-6" aria-hidden />
        </span>
        <span className="truncate px-1.5 pt-2 font-heading text-lg leading-none">{t("cycle:todayView.pick")}</span>
        <span className="pb-2 text-xs">&nbsp;</span>
        <span className="block truncate bg-secondary px-1 py-1.5 text-[0.7rem] font-extrabold tracking-[0.06em] text-muted-foreground uppercase">
          {slotLabel}
        </span>
      </>
    );
    return onPick ? (
      <button type="button" onClick={onPick} className={cn(cardClass(leader), "hover:-translate-y-0.5 active:scale-[0.97]")}>
        {body}
      </button>
    ) : (
      <div className={cn(cardClass(leader), "opacity-70")}>{body}</div>
    );
  }

  const { agent, uniform } = refItem;
  const uniformLabel = uniform.slug === "padrao" ? null : uniform.name;
  const dim = !agent.active || !uniform.active || owned === false;
  const label = [
    `${agent.name}${uniformLabel ? ` — ${uniformLabel}` : ""}`,
    slotLabel,
    ctp ? `CTP ${ctp.typeName ?? ctp.type}` : null,
    damageDealer ? t("common:team.damageDealer") : null,
  ]
    .filter(Boolean)
    .join(", ");

  const content = (
    <>
      <span className="relative block aspect-square overflow-hidden bg-deep/50">
        {uniform.portrait ? (
          // eslint-disable-next-line @next/next/no-img-element -- retratos vêm do catálogo (Supabase), já no tamanho certo
          <img src={uniform.portrait} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover", dim && "opacity-45 grayscale")} />
        ) : (
          <span className="flex size-full items-center justify-center font-heading text-2xl text-muted-foreground">{initials(agent.name)}</span>
        )}
        {/* Sombra no pé da foto: os selos de baixo continuam legíveis em retratos claros. */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-b from-transparent to-black/50" />
        {striker && (
          <Hint label={t("common:team.striker", { name: striker.agent.name })}>
            <span className="absolute top-1.5 left-1.5 z-10 block size-8 overflow-hidden rounded-full bg-card ring-2 ring-striker sm:size-9">
              {striker.uniform.portrait && (
                // eslint-disable-next-line @next/next/no-img-element -- idem
                <img src={striker.uniform.portrait} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              )}
            </span>
          </Hint>
        )}
        {damageDealer && (
          <span className="absolute top-1.5 right-1.5 z-10 rounded-[4px] bg-striker px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-[0.06em] text-[#2a0d00] uppercase">
            {t("cycle:todayView.damage")}
          </span>
        )}
        {ctp && <CtpBadge ctp={ctp} size={leader ? "lg" : "md"} className="absolute bottom-1 left-1 z-10" />}
        {stunEffect && (
          <Hint label={t("common:season.stuns", { effect: t(`common:effects.${stunEffect}`) })}>
            <span className="absolute right-1.5 bottom-1.5 z-10 flex size-6 overflow-hidden rounded-[4px] ring-2 ring-card">
              <BossEffectIcon effect={stunEffect} className="size-6 rounded-none" />
            </span>
          </Hint>
        )}
        {owned && !stunEffect && (
          <span
            className="absolute right-1.5 bottom-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-ok text-background ring-2 ring-card"
            aria-label={t("common:team.owned")}
          >
            <CheckIcon className="size-3" />
          </span>
        )}
      </span>
      <span className={cn("truncate px-1.5 pt-2 font-heading leading-[1.05]", leader ? "text-[1.22rem]" : "text-[1.12rem]", dim && "opacity-60")}>
        {agent.name}
      </span>
      <span className="truncate px-1.5 pb-2 text-xs text-muted-foreground">{uniformLabel ?? t("cycle:todayView.defaultUniform")}</span>
      <PositionBar label={slotLabel} leader={leader} />
    </>
  );

  if (href) {
    return (
      <Link href={href} aria-label={label} className={cn(cardClass(leader), "outline-none hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring")}>
        {content}
      </Link>
    );
  }
  return (
    <div role="group" aria-label={label} className={cardClass(leader)}>
      {content}
    </div>
  );
}
