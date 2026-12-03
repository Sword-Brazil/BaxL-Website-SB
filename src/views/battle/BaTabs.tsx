import Link from "next/link";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next/pages";
import { cn } from "@/lib/utils";

/** Abas da Batalha de Aliança (design system v2): Hoje · 28 dias · Pontos · Estatísticas. */
export const BA_TABS = [
  { href: "/", key: "today" },
  { href: "/ciclo", key: "cycle" },
  { href: "/minhas-pontuacoes", key: "scores" },
  { href: "/estatisticas", key: "stats" },
] as const;

export const isBaPath = (pathname: string) => BA_TABS.some((tab) => tab.href === pathname);

export function BaTabs() {
  const { t } = useTranslation("common");
  const { pathname } = useRouter();
  return (
    <nav aria-label={t("nav.battle")} className="mb-4 flex gap-0.5 rounded-md min-[400px]:gap-1 bg-deep p-[3px] ring-1 ring-border lg:max-w-xl">
      {BA_TABS.map((tab) => {
        const on = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              // Cada aba ocupa a largura do próprio texto mais uma parte igual da sobra (flex: 1 1 auto):
              // "Estatísticas", a mais longa, não encosta na borda. Abaixo de 400px a fonte diminui um pouco.
              "flex min-h-[38px] flex-auto items-center justify-center rounded-[5px] px-2 text-[0.8rem] font-semibold whitespace-nowrap transition-colors min-[400px]:px-3 min-[400px]:text-sm",
              on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`ba.tabs.${tab.key}`)}
          </Link>
        );
      })}
    </nav>
  );
}
