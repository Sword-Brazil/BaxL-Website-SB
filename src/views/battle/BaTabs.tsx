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
    <nav aria-label={t("nav.battle")} className="mb-4 grid auto-cols-fr grid-flow-col gap-1 rounded-md bg-deep p-[3px] ring-1 ring-border lg:max-w-xl">
      {BA_TABS.map((tab) => {
        const on = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex min-h-[38px] items-center justify-center rounded-[5px] px-2 text-sm font-semibold whitespace-nowrap transition-colors",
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
