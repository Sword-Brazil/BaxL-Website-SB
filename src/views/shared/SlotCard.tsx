import Link from "next/link";
import { useTranslation } from "next-i18next/pages";
import { CheckIcon, CrownIcon, PlusIcon } from "lucide-react";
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

/** Rótulo da posição acima do nome: discreto nas laterais, dourado com coroa no líder. */
function PositionLabel({ label, leader }: { label: string; leader?: boolean }) {
  return (
    <span
      className={cn(
        "flex items-center justify-center gap-1 truncate text-[0.62rem] font-bold tracking-[0.14em] uppercase",
        leader ? "text-gold" : "text-muted-foreground",
      )}
    >
      {leader && <CrownIcon className="size-3 shrink-0" aria-hidden />}
      {label}
    </span>
  );
}

const cardClass = (leader?: boolean) =>
  cn(
    "group/slot relative flex w-full min-w-0 flex-col overflow-hidden rounded-md bg-card text-center ring-1 transition-[transform,box-shadow] duration-200",
    // Líder: contorno dourado fino e um brilho suave (no lugar da faixa dourada).
    leader
      ? "ring-gold/70 shadow-[0_10px_30px_-14px_color-mix(in_srgb,var(--gold)_65%,transparent),var(--glass-hi)]"
      : "ring-border shadow-[var(--glass-hi),var(--shadow-card)]",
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
        <span className="flex aspect-square items-center justify-center bg-foreground/[0.03] text-muted-foreground">
          <PlusIcon className="size-6" aria-hidden />
        </span>
        <span className="flex flex-col gap-1 px-1.5 pt-2 pb-2.5">
          <PositionLabel label={slotLabel} leader={leader} />
          <span className="truncate font-heading text-lg leading-none">{t("cycle:todayView.pick")}</span>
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
      <span className="relative block aspect-square overflow-hidden bg-foreground/[0.03]">
        {uniform.portrait ? (
          // eslint-disable-next-line @next/next/no-img-element -- retratos vêm do catálogo (Supabase), já no tamanho certo
          <img src={uniform.portrait} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover", dim && "opacity-45 grayscale")} />
        ) : (
          <span className="flex size-full items-center justify-center font-heading text-2xl text-muted-foreground">{initials(agent.name)}</span>
        )}
        {/* Sombra no pé da foto: os selos de baixo continuam legíveis em retratos claros. */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-b from-transparent to-black/40" />
        {striker && (
          <Hint label={t("common:team.striker", { name: striker.agent.name })}>
            <span className="absolute top-1 left-1 z-10 block size-6 overflow-hidden rounded-full bg-card shadow-md ring-[1.5px] ring-striker/90 sm:top-1.5 sm:left-1.5 sm:size-9 sm:ring-2">
              {striker.uniform.portrait && (
                // eslint-disable-next-line @next/next/no-img-element -- idem
                <img src={striker.uniform.portrait} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              )}
            </span>
          </Hint>
        )}
        {damageDealer && (
          <span className="absolute top-1 right-1 z-10 rounded-full bg-striker/90 px-1.5 py-px text-[0.5rem] sm:top-1.5 sm:right-1.5 sm:px-2 sm:text-[0.58rem] font-bold tracking-[0.08em] text-[#2a0d00] uppercase shadow-sm backdrop-blur-sm">
            {t("cycle:todayView.damage")}
          </span>
        )}
        {ctp && <CtpBadge ctp={ctp} size={leader ? "slotLg" : "slot"} className="absolute bottom-1 left-1 z-10" />}
        {stunEffect && (
          <Hint label={t("common:season.stuns", { effect: t(`common:effects.${stunEffect}`) })}>
            <span className="absolute right-1 bottom-1 z-10 flex size-5 overflow-hidden rounded-[4px] ring-[1.5px] ring-card sm:right-1.5 sm:bottom-1.5 sm:size-6 sm:ring-2">
              <BossEffectIcon effect={stunEffect} className="size-5 rounded-none sm:size-6" />
            </span>
          </Hint>
        )}
        {owned && !stunEffect && (
          <span
            className="absolute right-1 bottom-1 z-10 flex size-4 items-center justify-center rounded-full bg-ok text-background ring-[1.5px] ring-card sm:right-1.5 sm:bottom-1.5 sm:size-5 sm:ring-2"
            aria-label={t("common:team.owned")}
          >
            <CheckIcon className="size-2.5 sm:size-3" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-1 px-1.5 pt-2 pb-2.5">
        <PositionLabel label={slotLabel} leader={leader} />
        <span className={cn("truncate font-heading leading-[1.05]", leader ? "text-[1.22rem]" : "text-[1.12rem]", dim && "opacity-60")}>{agent.name}</span>
        <span className="truncate text-xs text-muted-foreground">{uniformLabel ?? t("cycle:todayView.defaultUniform")}</span>
      </span>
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
