import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next/pages";
import { AnimatePresence, motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { MenuIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Medidas da barra (px). O círculo sobe RISE acima do topo da barra: a página reserva esse espaço. */
const BAR_H = 62;
const CIRCLE = 54;
const RISE = 22;
/**
 * Recorte ("berço") em volta do círculo: meia-largura e profundidade com ~6px de folga ao redor dele
 * (o centro do círculo fica CIRCLE/2 - RISE abaixo do topo da barra), e o arredondamento das quinas.
 */
const NOTCH_W = CIRCLE / 2 + 7;
const NOTCH_DEPTH = CIRCLE / 2 - RISE + CIRCLE / 2 + 6;
const SHOULDER = 10;
/** Constante da curva de Bézier que aproxima um quarto de elipse. */
const K = 0.5523;

/**
 * Posição do círculo (em fração da largura) guardada fora do componente: a barra fica no _app e não
 * é recriada ao navegar, mas some e volta (ex.: ao sair e entrar de novo) sem pular de lugar.
 */
let lastPosition: number | null = null;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Caminho da barra com o berço (meia elipse) centrado em `cx` e quinas arredondadas onde ele encontra
 * o topo. Com `depth` 0, a barra fica reta (nenhuma aba ativa).
 */
function barPath(width: number, cx: number, depth: number) {
  const k = depth / NOTCH_DEPTH; // 0..1: as quinas acompanham o berço ao achatar
  const w = NOTCH_W;
  const sh = SHOULDER * k;
  const top = Math.min(4, depth); // a curva começa um pouco abaixo do topo, depois da quina
  return [
    `M0 0`,
    `H${cx - w - sh}`,
    `Q${cx - w} 0 ${cx - w} ${top}`,
    `C${cx - w} ${top + (depth - top) * K} ${cx - w * K} ${depth} ${cx} ${depth}`,
    `C${cx + w * K} ${depth} ${cx + w} ${top + (depth - top) * K} ${cx + w} ${top}`,
    `Q${cx + w} 0 ${cx + w + sh} 0`,
    `H${width}`,
    `V${BAR_H + 40}`,
    `H0`,
    `Z`,
  ].join(" ");
}

export interface CurvedTab {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Menu de baixo do celular no estilo "curved bottom tabs": a aba ativa vira um círculo flutuante com
 * o gradiente do botão principal, encaixado num recorte da barra. Ao trocar de aba, o recorte e o
 * círculo deslizam juntos (mola). O último item ("Mais") abre o painel com o resto e não fica ativo.
 * Com "reduzir movimento" no aparelho, tudo muda de lugar sem animar.
 */
export function CurvedTabBar({ tabs, activeIndex, onMore }: { tabs: CurvedTab[]; activeIndex: number; onMore: () => void }) {
  const { t } = useTranslation("common");
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  // Toque: o círculo já vai para a aba tocada, antes de a próxima página carregar.
  const [pressed, setPressed] = useState<number | null>(null);
  // A barra persiste entre páginas (_app): ao terminar (ou falhar) a navegação, vale a aba da URL.
  const { events } = useRouter();
  useEffect(() => {
    const clear = () => setPressed(null);
    events.on("routeChangeComplete", clear);
    events.on("routeChangeError", clear);
    return () => {
      events.off("routeChangeComplete", clear);
      events.off("routeChangeError", clear);
    };
  }, [events]);
  const active = pressed ?? activeIndex;
  const count = tabs.length + 1; // + "Mais"
  const target = active >= 0 ? (active + 0.5) / count : (lastPosition ?? 0.5);

  const spring = { stiffness: 380, damping: 32, mass: 0.9 };
  const pos = useSpring(lastPosition ?? target, spring);
  const depth = useSpring(active >= 0 ? NOTCH_DEPTH : 0, spring);
  const cx = useTransform(pos, (p) => p * width);
  const d = useTransform([cx, depth], ([x, dd]) => barPath(width, x as number, dd as number));
  const circleX = useTransform(cx, (x) => x - CIRCLE / 2);
  const circleScale = useTransform(depth, [0, NOTCH_DEPTH], [0, 1]);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (reduce) {
      pos.jump(target);
      depth.jump(active >= 0 ? NOTCH_DEPTH : 0);
    } else {
      pos.set(target);
      depth.set(active >= 0 ? NOTCH_DEPTH : 0);
    }
    if (active >= 0) lastPosition = target;
  }, [target, active, reduce, pos, depth]);

  const ActiveIcon = active >= 0 ? tabs[active]?.icon : null;

  return (
    <nav
      ref={ref}
      aria-label={t("nav.menu")}
      className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] min-[900px]:hidden"
      style={{ height: `calc(${BAR_H}px + env(safe-area-inset-bottom))` }}
    >
      {/* Antes de medir a largura (1º desenho), uma barra reta no lugar. */}
      {width === 0 && <span aria-hidden className="absolute inset-0 border-t border-border bg-background/95" />}
      {/* A barra com o recorte; o fundo continua até a área segura de baixo (iPhone). */}
      {width > 0 && (
        <svg className="pointer-events-none absolute inset-x-0 top-0 h-[calc(100%+1px)] w-full overflow-visible drop-shadow-[0_-4px_12px_rgb(15_26_51/0.08)] dark:drop-shadow-[0_-6px_16px_rgb(0_0_0/0.3)]" aria-hidden>
          <motion.path d={d} className="fill-background/95 stroke-border" strokeWidth={1} />
        </svg>
      )}

      {/* Círculo flutuante com o ícone da aba ativa. */}
      {width > 0 && (
        <motion.span
          aria-hidden
          className="btn-go pointer-events-none absolute top-0 left-0 flex items-center justify-center rounded-full"
          style={{ x: circleX, y: -RISE, width: CIRCLE, height: CIRCLE, scale: circleScale }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {ActiveIcon && (
              <motion.span
                key={active}
                initial={{ opacity: 0, scale: 0.4, rotate: -30 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.4, rotate: 30 }}
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className="flex"
              >
                <ActiveIcon className="size-6" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
      )}

      <div className="relative grid h-[62px]" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {tabs.map((tab, i) => {
          const on = i === active;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={() => setPressed(i)}
              aria-current={i === activeIndex ? "page" : undefined}
              className="flex flex-col items-center justify-end gap-1 pb-2 text-[0.7rem] font-semibold outline-none focus-visible:text-energy"
            >
              {/* O ícone da aba ativa sobe para o círculo; aqui fica só o espaço dele. */}
              <motion.span
                animate={{ opacity: on ? 0 : 1, y: on ? 10 : 0 }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 30 }}
                className="flex text-muted-foreground"
              >
                <Icon className="size-6" aria-hidden />
              </motion.span>
              <span className={cn("transition-colors", on ? "text-foreground" : "text-muted-foreground")}>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          className="flex flex-col items-center justify-end gap-1 pb-2 text-[0.7rem] font-semibold text-muted-foreground outline-none focus-visible:text-energy"
        >
          <MenuIcon className="size-6" aria-hidden />
          {t("nav.more")}
        </button>
      </div>
    </nav>
  );
}

/** Espaço que o círculo ocupa acima da barra (para quem fica preso logo acima dela). */
export const TAB_BAR_RISE = RISE;
