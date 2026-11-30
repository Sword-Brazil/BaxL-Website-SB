import Image from "next/image";
import { useTranslation } from "next-i18next/pages";
import { ArrowUpRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { sairaFont } from "@/styles/fonts";

/**
 * Os outros sites da aliança. Cada cartão reproduz o visual do próprio site (cores, fonte e logo),
 * para o jogador reconhecer onde vai cair: por isso são escuros nos dois temas, como os originais.
 */
const SITES = [
  { key: "artifacts", url: "https://meusartefatosmff.web.app" },
  { key: "cards", url: "https://mffcards.web.app" },
  { key: "scores", url: "https://swordtabelas.web.app" },
] as const;

type SiteKey = (typeof SITES)[number]["key"];

/** Visual de cada site, tirado do CSS publicado deles (variáveis de cor, fonte e botões). */
const SKINS: Record<
  SiteKey,
  { card: string; header: string; eyebrow: string; title: string; text: string; chip: string; button: string; domain: string }
> = {
  // meusartefatosmff: slate (#0f172a / #1e293b), teal #2dd4bf, Inter black em caixa alta.
  artifacts: {
    card: "bg-[#0f172a] border-[#334155] hover:border-[#2dd4bf] focus-visible:border-[#2dd4bf] hover:shadow-[0_0_28px_rgba(45,212,191,0.3)]",
    header: "bg-[rgba(15,23,42,0.98)] border-[#334155]",
    eyebrow: "text-[#2dd4bf]",
    title: "font-black text-white",
    text: "text-[#94a3b8]",
    chip: "bg-[#1e293b] text-[#f1f5f9] border-[#334155]",
    button: "rounded-lg bg-[#2dd4bf] font-black tracking-widest text-[#0f172a] uppercase shadow-[0_0_16px_rgba(45,212,191,0.3)] group-hover:bg-[#5eead4]",
    domain: "text-[#64748b]",
  },
  // mffcards: azul-noite (#040914) com brilho radial, ciano #00f0ff, painel de vidro.
  cards: {
    card: "bg-[#040914] bg-[radial-gradient(circle_at_50%_0%,#0d1b3e_0%,#040914_60%)] border-[rgba(0,240,255,0.15)] shadow-[0_10px_40px_rgba(0,0,0,0.6)] hover:border-[#00f0ff] focus-visible:border-[#00f0ff] hover:shadow-[0_0_28px_rgba(0,240,255,0.25)]",
    header: "bg-[rgba(4,9,20,0.95)] border-[#1e3a8a]",
    eyebrow: "text-[#00f0ff]",
    title: "font-black text-white",
    text: "text-[#94a3b8]",
    chip: "bg-[#0f172a] text-[#e2e8f0] border-[#1e3a8a]",
    button: "rounded-lg border border-[#00f0ff] bg-[rgba(0,240,255,0.1)] font-black tracking-widest text-[#00f0ff] uppercase group-hover:bg-[#00f0ff] group-hover:text-[#040914]",
    domain: "text-[#3b5b9a]",
  },
  // swordtabelas: grafite (#0e0f12 / #16181d), dourado #d4a72c, Saira itálica em caixa alta.
  scores: {
    card: "bg-[#0e0f12] border-[#272b34] border-t-[#d4a72c]/60 hover:border-[#d4a72c] focus-visible:border-[#d4a72c] hover:shadow-[0_0_28px_rgba(212,167,44,0.22)]",
    header: "bg-[#16181d] border-[#272b34]",
    eyebrow: "text-[#d4a72c]",
    title: cn(sairaFont.className, "font-extrabold italic text-[#e8eaee]"),
    text: "text-[#8b91a0]",
    chip: "rounded-full bg-[#2a2312] font-semibold text-[#d4a72c] border-[#d4a72c]/40",
    button: cn(sairaFont.className, "rounded-full bg-[#d4a72c] font-extrabold tracking-wider text-[#0e0f12] uppercase group-hover:bg-[#e3bb4a]"),
    domain: "text-[#5b616e]",
  },
};

/** Logo do Catálogo de Artefatos: hexágono com o núcleo teal pulsando e um "+". */
function ArtifactsLogo() {
  return (
    <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden className="shrink-0">
      <path d="M20 2L35.5885 11V29L20 38L4.41154 29V11L20 2Z" stroke="#334155" strokeWidth="2" fill="#0f172a" />
      <path className="site-hex-core" d="M20 8L30 14V26L20 32L10 26V14L20 8Z" stroke="#2DD4BF" strokeWidth="2" fill="rgba(45, 212, 191, 0.1)" />
      <path d="M20 15V25M15 20H25" stroke="#2DD4BF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Logo do Simulador de Cartas: duas cartas, a da frente com a estrela roxa. */
function CardsLogo() {
  return (
    <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden className="shrink-0">
      <rect x="6" y="8" width="20" height="26" rx="2" stroke="#334155" strokeWidth="2" fill="#0f172a" transform="rotate(-12 16 21)" />
      <rect className="site-hex-core" x="14" y="6" width="20" height="28" rx="2" stroke="#2DD4BF" strokeWidth="2" fill="rgba(45, 212, 191, 0.1)" />
      <path d="M24 13L25.5 17H30L26.5 19.5L27.5 24L24 21.5L20.5 24L21.5 19.5L18 17H22.5L24 13Z" fill="#8B5CF6" stroke="#1e293b" strokeWidth="1" />
    </svg>
  );
}

function ScoresLogo() {
  return <Image src="/brand/sites/sword-tracker.png" alt="" width={64} height={36} className="h-9 w-auto shrink-0" />;
}

const LOGOS: Record<SiteKey, () => React.JSX.Element> = { artifacts: ArtifactsLogo, cards: CardsLogo, scores: ScoresLogo };

/** Título no cabeçalho do cartão, como no topo de cada site. */
function SiteTitle({ site }: { site: SiteKey }) {
  const { t } = useTranslation("sites");
  const skin = SKINS[site];
  if (site === "scores") {
    // "Alliance Score Tracker", com "Score" em dourado, igual ao cabeçalho do site.
    return (
      <span className={cn("text-base leading-tight tracking-wider uppercase sm:text-lg", skin.title)}>
        Alliance <span className="text-[#d4a72c]">Score</span> Tracker
      </span>
    );
  }
  return <span className={cn("truncate text-base leading-tight tracking-wider uppercase", skin.title)}>{t(`${site}.logo`)}</span>;
}

function SiteCard({ site, url }: { site: SiteKey; url: string }) {
  const { t } = useTranslation("sites");
  const skin = SKINS[site];
  const Logo = LOGOS[site];
  const features = t(`${site}.features`, { returnObjects: true }) as string[];
  const domain = new URL(url).host;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("openLabel", { name: t(`${site}.name`) })}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border transition-[border-color,box-shadow,transform] duration-200 outline-none",
        "hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:hover:translate-y-0",
        skin.card,
      )}
    >
      {site === "scores" && (
        // O número gigante e apagado dos cartões do pódio do Tracker.
        <span
          aria-hidden
          className={cn(sairaFont.className, "pointer-events-none absolute top-16 -right-1 text-9xl leading-none font-extrabold text-white/5 italic select-none")}
        >
          1
        </span>
      )}
      <div className={cn("flex h-16 items-center gap-3 border-b px-4", skin.header)}>
        <Logo />
        <span className="flex min-w-0 flex-col">
          {site !== "scores" && (
            <span className={cn("mb-1 text-[0.6rem] leading-none font-bold tracking-[0.3em] uppercase", skin.eyebrow)}>{t(`${site}.eyebrow`)}</span>
          )}
          <span className="min-w-0">
            <SiteTitle site={site} />
          </span>
        </span>
      </div>

      <div className="relative flex flex-1 flex-col gap-4 p-4">
        <div className="flex flex-col gap-1">
          <h2 className={cn("text-sm font-semibold tracking-wide uppercase", skin.eyebrow)}>{t(`${site}.name`)}</h2>
          <p className={cn("text-sm leading-relaxed", skin.text)}>{t(`${site}.description`)}</p>
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {features.map((f) => (
            <li key={f} className={cn("rounded-md border px-2 py-0.5 text-xs", skin.chip)}>
              {f}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-2 pt-2">
          <span className={cn("flex h-11 items-center justify-center gap-1.5 px-4 text-sm transition-colors", skin.button)}>
            {t("open")}
            <ArrowUpRightIcon className="size-4" aria-hidden />
          </span>
          <span className={cn("text-center font-mono text-xs", skin.domain)}>{domain}</span>
        </div>
      </div>
    </a>
  );
}

export function AllianceSitesView() {
  const { t } = useTranslation("sites");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-bold tracking-wider text-energy uppercase">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SITES.map((s) => (
          <SiteCard key={s.key} site={s.key} url={s.url} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t("note")}</p>
    </div>
  );
}
