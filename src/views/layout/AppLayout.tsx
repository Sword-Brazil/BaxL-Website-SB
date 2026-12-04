import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next/pages";
import { useTheme } from "next-themes";
import { BarChart3Icon, BellIcon, CircleHelpIcon, CloudCheckIcon, HammerIcon, LanguagesIcon, LayoutGridIcon, LogInIcon, LogOutIcon, MoonIcon, NotebookPenIcon, RotateCwIcon, ShieldIcon, SunIcon, SwordsIcon, UserRoundIcon, UsersRoundIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, navigationMenuTriggerStyle } from "@/components/ui/navigation-menu";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isBaPath } from "@/views/battle/BaTabs";
import { displayName } from "@/models/domain/types";
import { useCriticalErrorStore } from "@/viewmodels/stores/criticalErrorStore";
import { useAuthViewModel } from "@/viewmodels/useAuthViewModel";
import { MaintenanceScreen } from "@/views/status/MaintenanceScreen";
import { BrandMark } from "./BrandMark";
import { CurvedTabBar } from "./CurvedTabBar";
import { FADE_UP_EASE } from "@/views/shared/FadeUp";
import { CriticalErrorBanner } from "./CriticalErrorBanner";
import { StartPageMenu } from "./StartPageMenu";
import { FontSizeMenu } from "./FontSizeMenu";
import { SecurityNotices } from "./SecurityNotices";
import { NicknameMenu } from "./NicknameMenu";
import { SelectionsSyncDialog } from "./SelectionsSyncDialog";
import { SupportButton, SupportFooter } from "./SupportFooter";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { pushApi } from "@/models/api/push";

/**
 * Menu principal do design system v2: BA (com as abas Hoje · 28 dias · Pontos · Estatísticas),
 * Meu elenco e Rotações. No PC fica no topo (a partir de 900px); no celular, no menu de baixo.
 */
const NAV: { href: string; key: string; short: string; icon: LucideIcon }[] = [
  { href: "/", key: "battle", short: "ba", icon: SwordsIcon },
  { href: "/meu-elenco", key: "roster", short: "rosterShort", icon: UsersRoundIcon },
  { href: "/rotacoes", key: "rotations", short: "rotations", icon: RotateCwIcon },
];

/** Painel "Mais" do celular: todas as telas, inclusive a Administração para administradores. */
function MobileNav({ pathname }: { pathname: string }) {
  const { t } = useTranslation("common");
  const { isAdmin } = useAuthViewModel();
  const items = [
    ...NAV,
    { href: "/estatisticas", key: "stats" } as const,
    { href: "/minhas-pontuacoes", key: "scores" } as const,
    { href: "/sites-da-alianca", key: "sites" } as const,
    { href: "/notificacoes", key: "notifications" } as const,
    { href: "/sobre", key: "about" } as const,
    ...(isAdmin ? [{ href: "/admin", key: "admin" } as const] : []),
  ];
  return (
    <nav className="flex flex-col gap-1 px-4">
      {items.map((item) => (
        <SheetClose asChild key={item.href}>
          <Button
            asChild
            variant={isActive(pathname, item.href) ? "secondary" : "ghost"}
            size="touch"
            className="justify-start font-semibold"
          >
            <Link href={item.href}>
              {item.key === "admin" && <ShieldIcon data-icon="inline-start" />}
              {item.key === "about" && <CircleHelpIcon data-icon="inline-start" />}
              {item.key === "notifications" && <BellIcon data-icon="inline-start" />}
              {item.key === "sites" && <LayoutGridIcon data-icon="inline-start" />}
              {item.key === "stats" && <BarChart3Icon data-icon="inline-start" />}
              {item.key === "scores" && <NotebookPenIcon data-icon="inline-start" />}
              {"icon" in item && <item.icon data-icon="inline-start" />}
              {t(`nav.${item.key}`)}
            </Link>
          </Button>
        </SheetClose>
      ))}
    </nav>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Item do menu principal ativo: a BA vale para as quatro abas dela. */
const isNavActive = (pathname: string, href: string) => (href === "/" ? isBaPath(pathname) : isActive(pathname, href));


function LanguageMenu({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-touch" className={className} aria-label={t("language.label")}>
          <LanguagesIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("language.label")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={router.locale}
          onValueChange={(locale) => router.push({ pathname: router.pathname, query: router.query }, router.asPath, { locale })}
        >
          {(router.locales ?? []).map((l) => (
            <DropdownMenuRadioItem key={l} value={l}>
              {t(`language.${l}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle({ className }: { className?: string }) {
  const { t } = useTranslation("common");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon-touch"
      className={className}
      aria-label={t("theme.toggle")}
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <SunIcon className="hidden dark:block" />
      <MoonIcon className="dark:hidden" />
    </Button>
  );
}

/** Conta: "Entrar" para visitantes; para quem entrou, o nome, a administração (curadoria) e "Sair". */
function AccountMenu() {
  const { t } = useTranslation("common");
  const { user, isAdmin, isLoading, logout } = useAuthViewModel();
  const router = useRouter();
  // Enquanto confere a sessão: um spinner no lugar do botão (sem pular o layout).
  if (isLoading) {
    return (
      <span className="flex size-11 items-center justify-center" role="status" aria-label={t("states.loading")}>
        <Spinner className="text-muted-foreground" />
      </span>
    );
  }
  if (!user) {
    return (
      <Button asChild variant="ghost" size="icon-touch" className="sm:w-auto sm:px-3" aria-label={t("nav.login")}>
        <Link href="/entrar">
          <LogInIcon data-icon="inline-start" />
          <span className="hidden sm:inline">{t("nav.login")}</span>
        </Link>
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-touch" aria-label={t("nav.account")}>
          {isAdmin ? <ShieldIcon /> : <UserRoundIcon />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate">{displayName(user)}</span>
          <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
            <CloudCheckIcon className="size-3.5" />
            {t("nav.synced")}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <StartPageMenu />
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/sobre">
            <CircleHelpIcon />
            {t("nav.about")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/sites-da-alianca">
            <LayoutGridIcon />
            {t("nav.sites")}
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldIcon />
              {t("nav.admin")}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={async () => {
            await logout();
            router.push("/entrar");
          }}
        >
          <LogOutIcon />
          {t("nav.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Admin com o modo manutenção ligado: ele usa o site, mas lembra que os outros estão bloqueados. */
function AdminMaintenanceBanner() {
  const { t } = useTranslation("common");
  const { isAdmin } = useAuthViewModel();
  const state = useQuery({ queryKey: ["maintenance"], queryFn: pushApi.maintenance, enabled: isAdmin, refetchInterval: 60_000 });
  if (!isAdmin || !state.data?.on) return null;
  return (
    <Alert className="mb-4 border-destructive/40 bg-destructive/5">
      <HammerIcon className="text-destructive" />
      <AlertTitle className="whitespace-normal">{t("maintenance.adminBanner.title")}</AlertTitle>
      <AlertDescription>
        {t("maintenance.adminBanner.text")}{" "}
        <Link href="/admin/avisos" className="font-medium text-energy hover:underline">
          {t("maintenance.adminBanner.link")}
        </Link>
      </AlertDescription>
    </Alert>
  );
}

export function AppLayout({ title, children, wide = false }: { title?: string; children: ReactNode; wide?: boolean }) {
  const { t } = useTranslation("common");
  const { pathname } = useRouter();
  // Site privado: quem ainda não entrou (só vê a tela de login) não tem navegação.
  const { isLoggedIn } = useAuthViewModel();
  // Banco e código fora de sincronia: a tela de manutenção ocupa o lugar de qualquer página.
  // A tela de login nunca fica coberta: é por ela que o admin entra durante a manutenção.
  const maintenance = useCriticalErrorStore((s) => s.kind === "MAINTENANCE") && pathname !== "/entrar";
  const pageTitle = title ? `${title} · ${t("brand.name")}` : t("brand.title");

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:image" content="/brand/og-logo.jpg" />
      </Head>
      {/* Com o menu de baixo (celular, logado), a página reserva o espaço dele no fim. */}
      <div className={cn("flex min-h-dvh flex-col", isLoggedIn && "pb-[calc(var(--tabbar)+var(--tabbar-rise)+env(safe-area-inset-bottom))] min-[900px]:pb-0")}>
        {/* Topo do v2: translúcido com desfoque e uma linha em gradiente que acende no meio. */}
        <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-[14px] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-transparent after:via-energy/45 after:to-transparent">
          <div className={cn("mx-auto flex h-16 items-center gap-3 px-4", wide ? "max-w-7xl" : "max-w-6xl")}>
            <BrandMark compact={isLoggedIn} />

            {isLoggedIn && (
              <NavigationMenu viewport={false} className="ml-4 hidden min-[900px]:flex">
                <NavigationMenuList>
                  {NAV.map((item) => (
                    <NavigationMenuItem key={item.href}>
                      <NavigationMenuLink
                        asChild
                        active={isNavActive(pathname, item.href)}
                        className={cn(
                          navigationMenuTriggerStyle(),
                          "font-semibold text-muted-foreground hover:text-foreground data-active:bg-transparent data-active:text-foreground data-active:[&_svg]:text-energy",
                        )}
                      >
                        <Link href={item.href} className="flex-row gap-2">
                          <item.icon className="size-4" aria-hidden />
                          {t(`nav.${item.key}`)}
                        </Link>
                      </NavigationMenuLink>
                    </NavigationMenuItem>
                  ))}
                </NavigationMenuList>
              </NavigationMenu>
            )}

            <div className="ml-auto flex items-center gap-1">
              {isLoggedIn && <SupportButton />}
              {isLoggedIn && (
                // Fora do menu principal do PC (não cabe mais um item em 1280px): ícone ao lado do sino.
                <Button
                  asChild
                  variant="ghost"
                  size="icon-sm"
                  className={cn("hidden sm:inline-flex", isActive(pathname, "/sites-da-alianca") && "text-energy")}
                  aria-label={t("nav.sites")}
                  title={t("nav.sites")}
                >
                  <Link href="/sites-da-alianca">
                    <LayoutGridIcon />
                  </Link>
                </Button>
              )}
              {isLoggedIn && (
                <Button asChild variant="ghost" size="icon-sm" className="hidden sm:inline-flex" aria-label={t("nav.notifications")} title={t("nav.notifications")}>
                  <Link href="/notificacoes">
                    <BellIcon />
                  </Link>
                </Button>
              )}
              <LanguageMenu className="hidden sm:inline-flex" />
              <FontSizeMenu className="hidden sm:inline-flex" />
              <ThemeToggle className="hidden sm:inline-flex" />
              {isLoggedIn && <NicknameMenu />}
              {/* Na própria tela de login o botão "Entrar" seria redundante. */}
              {pathname !== "/entrar" && <AccountMenu />}
            </div>
          </div>
        </header>

        <main className={cn("mx-auto w-full flex-1 px-4 py-6", wide ? "max-w-7xl" : "max-w-6xl")}>
          {maintenance ? (
            <MaintenanceScreen />
          ) : (
            // Transição de página: só o conteúdo entra com um fade curto de baixo para cima (o topo e o
            // menu de baixo ficam parados). Não segura a navegação: a página nova já está montada.
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: FADE_UP_EASE }}
            >
              <AdminMaintenanceBanner />
              <CriticalErrorBanner />
              <SecurityNotices />
              {children}
            </motion.div>
          )}
        </main>
        <SelectionsSyncDialog />

        <footer className="border-t border-border py-6">
          <div className={cn("mx-auto flex flex-col gap-1 px-4 text-xs text-muted-foreground", wide ? "max-w-7xl" : "max-w-6xl")}>
            <p className="text-[0.7rem] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{t("footer.alliance")}</p>
            <p>{t("footer.disclaimer")}</p>
            <p>{t("footer.credit")}</p>
            {isLoggedIn && (
              <p>
                <Link href="/sobre" className="text-energy/90 underline-offset-4 hover:underline">
                  {t("nav.about")}
                </Link>
                {" · "}
                <Link href="/sites-da-alianca" className="text-energy/90 underline-offset-4 hover:underline">
                  {t("nav.sites")}
                </Link>
              </p>
            )}
            <SupportFooter />
          </div>
        </footer>
      </div>
    </>
  );
}

/**
 * Menu de baixo do celular (barra curva) e o painel "Mais". Fica no _app, fora das páginas: cada
 * página monta o próprio AppLayout, e a barra recriada a cada navegação interrompia a animação.
 */
export function PersistentMobileNav() {
  const { t } = useTranslation("common");
  const { pathname, events } = useRouter();
  const { isLoggedIn } = useAuthViewModel();
  const maintenance = useCriticalErrorStore((s) => s.kind === "MAINTENANCE");
  const [menuOpen, setMenuOpen] = useState(false);
  // Fecha o painel quando a navegação termina (o toque num item já fecha; isto cobre o voltar do navegador).
  useEffect(() => {
    const close = () => setMenuOpen(false);
    events.on("routeChangeComplete", close);
    return () => events.off("routeChangeComplete", close);
  }, [events]);
  if (!isLoggedIn || maintenance || pathname === "/entrar") return null;
  return (
    <>
      <CurvedTabBar
        tabs={NAV.map(({ href, short, icon }) => ({ href, label: t(`nav.${short}`), icon }))}
        activeIndex={NAV.findIndex(({ href }) => isNavActive(pathname, href))}
        onMore={() => setMenuOpen(true)}
      />
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        {/* Desliza inteiro da esquerda ao abrir e volta para a esquerda ao fechar. */}
        <SheetContent
          side="left"
          className="w-72 ease-out data-closed:duration-200 data-closed:slide-out-to-left! data-open:duration-300 data-open:slide-in-from-left!"
        >
          <SheetHeader>
            <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>
            <BrandMark />
          </SheetHeader>
          <Separator />
          <MobileNav pathname={pathname} />
          <Separator />
          <div className="flex items-center gap-1 px-4">
            <LanguageMenu />
            <FontSizeMenu />
            <ThemeToggle />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
