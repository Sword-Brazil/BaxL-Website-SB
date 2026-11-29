import { useRouter } from "next/router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "next-i18next/pages";
import { pushApi } from "@/models/api/push";
import { BRT_TIME_ZONE } from "@/models/rules/battleClock";
import Link from "next/link";
import { HammerIcon, RefreshCwIcon, ShieldIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuthViewModel } from "@/viewmodels/useAuthViewModel";
import { useMaintenanceViewModel } from "@/viewmodels/useMaintenanceViewModel";

/**
 * Site em manutenção: o banco de produção está numa versão diferente da do código (algo maior
 * sendo desenvolvido). Ocupa a página no lugar do conteúdo e sai sozinha quando o banco volta.
 */
export function MaintenanceScreen() {
  const { t } = useTranslation("common");
  const { checking, check } = useMaintenanceViewModel();
  const { locale, asPath } = useRouter();
  const { isLoggedIn } = useAuthViewModel();
  // Manutenção ligada pelo admin: a mensagem e a previsão de volta dele.
  const admin = useQuery({ queryKey: ["maintenance"], queryFn: pushApi.maintenance, refetchInterval: 30_000 });
  const manual = admin.data?.on ? admin.data : null;
  const until = manual?.until
    ? new Intl.DateTimeFormat(locale, { timeZone: BRT_TIME_ZONE, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(manual.until))
    : null;
  return (
    <div className="flex min-h-[60dvh] items-center justify-center py-8">
      <Card variant="panel" className="w-full max-w-lg text-center">
        <CardContent className="flex flex-col items-center gap-4 py-6" role="alert" aria-live="polite">
          <HammerIcon className="size-16 text-energy/80 sm:size-20" aria-hidden />
          <h1 className="font-heading text-2xl font-bold text-balance sm:text-3xl">{t("errors.MAINTENANCE.title")}</h1>
          <p className="text-sm text-pretty text-muted-foreground">{manual?.message || t("errors.MAINTENANCE.text")}</p>
          {until && <p className="text-sm font-medium text-energy">{t("maintenance.until", { time: until })}</p>}
          <p className="text-xs text-pretty text-muted-foreground">{t("maintenance.autoCheck")}</p>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button variant="energy" size="touch" className="w-full sm:w-auto" loading={checking} onClick={() => void check()}>
              <RefreshCwIcon data-icon="inline-start" />
              {checking ? t("maintenance.checking") : t("maintenance.retry")}
            </Button>
            {/* Admin usa o site durante a manutenção: entra por aqui. */}
            {!isLoggedIn && (
              <Button asChild variant="outline" size="touch" className="w-full sm:w-auto">
                <Link href={{ pathname: "/entrar", query: { next: asPath } }}>
                  <ShieldIcon data-icon="inline-start" />
                  {t("maintenance.adminLogin")}
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
