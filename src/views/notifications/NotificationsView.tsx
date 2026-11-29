import { useRouter } from "next/router";
import { useTranslation } from "next-i18next/pages";
import { BellIcon, BellOffIcon, CalendarClockIcon, ShareIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { MegaEvent } from "@/models/api/push";
import { BRT_TIME_ZONE } from "@/models/rules/battleClock";
import { pick } from "@/models/rules/localize";
import { REMINDER_LEADS } from "@/models/rules/pushMessages";
import type { PushPrefs } from "@/models/schemas/push";
import { useContentLang } from "@/viewmodels/useContentLang";
import { usePushViewModel, type PushStatus } from "@/viewmodels/usePushViewModel";
import { QueryState } from "@/views/shared/QueryState";

type Vm = ReturnType<typeof usePushViewModel>;
const KINDS: (keyof PushPrefs)[] = ["events", "meta", "maintenance"];

/** O que fazer quando o aparelho ainda não recebe notificações. */
function StatusNotice({ status }: { status: PushStatus }) {
  const { t } = useTranslation("notifications");
  if (status !== "install" && status !== "blocked" && status !== "unsupported") return null;
  return (
    <Alert className="border-spark/40 bg-spark/10">
      {status === "install" ? <ShareIcon className="text-spark" /> : <TriangleAlertIcon className="text-spark" />}
      <AlertTitle className="whitespace-normal">{t(`device.${status}.title`)}</AlertTitle>
      <AlertDescription>{t(`device.${status}.text`)}</AlertDescription>
    </Alert>
  );
}

function DeviceCard({ vm }: { vm: Vm }) {
  const { t } = useTranslation("notifications");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellIcon className="size-5 text-energy" />
          {t("device.title")}
        </CardTitle>
        <CardDescription>{t("device.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <StatusNotice status={vm.status} />
        {!vm.configured && <p className="text-sm text-muted-foreground">{t("device.notConfigured")}</p>}
        {vm.status === "off" && vm.configured && (
          <Button variant="energy" size="touch" className="self-start" loading={vm.busy} onClick={() => void vm.enable()}>
            <BellIcon data-icon="inline-start" />
            {t("device.enable")}
          </Button>
        )}
        {vm.status === "on" && vm.prefs && (
          <>
            <div className="flex flex-col gap-3">
              {KINDS.map((kind) => (
                <Field key={kind} orientation="horizontal" className="items-start">
                  <Switch id={`push-${kind}`} checked={vm.prefs![kind]} onCheckedChange={(v) => void vm.setPref(kind, v)} />
                  <div className="flex flex-col gap-0.5">
                    <FieldLabel htmlFor={`push-${kind}`}>{t(`kinds.${kind}.label`)}</FieldLabel>
                    <FieldDescription>{t(`kinds.${kind}.text`)}</FieldDescription>
                  </div>
                </Field>
              ))}
            </div>
            <Button variant="outline" size="sm" className="self-start" loading={vm.busy} onClick={() => void vm.disable()}>
              <BellOffIcon data-icon="inline-start" />
              {t("device.disable")}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function EventRow({ event, vm }: { event: MegaEvent; vm: Vm }) {
  const { t } = useTranslation("notifications");
  const { locale } = useRouter();
  const lang = useContentLang();
  const fmt = new Intl.DateTimeFormat(locale, { timeZone: BRT_TIME_ZONE, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const leads = event.myLeads ?? [];
  return (
    <li className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-heading font-bold">{pick(event.name, event.nameEn, lang)}</p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
          <CalendarClockIcon className="size-3.5" aria-hidden />
          {fmt.format(new Date(event.startsAt))}
          {event.endsAt && ` → ${fmt.format(new Date(event.endsAt))}`}
        </p>
      </div>
      {event.description && <p className="text-sm text-pretty text-muted-foreground">{event.description}</p>}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
        <span className="text-xs text-muted-foreground">{t("events.remind")}</span>
        <ToggleGroup
          type="multiple"
          size="sm"
          variant="outline"
          value={leads.map(String)}
          disabled={vm.savingEventId === event.id}
          className="flex-wrap"
          aria-label={t("events.remind")}
        >
          {REMINDER_LEADS.map((lead) => (
            <ToggleGroupItem key={lead} value={String(lead)} onClick={() => vm.toggleLead(event, lead)}>
              {t(`events.leads.${lead}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </li>
  );
}

function EventsCard({ vm }: { vm: Vm }) {
  const { t } = useTranslation("notifications");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarClockIcon className="size-5 text-energy" />
          {t("events.title")}
        </CardTitle>
        <CardDescription>{t("events.text")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {vm.status !== "on" && vm.events.length > 0 && <p className="text-xs text-spark">{t("events.needsDevice")}</p>}
        <QueryState isLoading={vm.eventsLoading} isError={vm.eventsError} retry={vm.retryEvents}>
          {vm.events.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">{t("events.empty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {vm.events.map((event) => (
                <EventRow key={event.id} event={event} vm={vm} />
              ))}
            </ul>
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}

/** Notificações no celular/PC: ativar no aparelho, escolher os tipos e os lembretes dos mega eventos. */
export function NotificationsView() {
  const { t } = useTranslation("notifications");
  const vm = usePushViewModel();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 font-heading text-3xl font-bold">
          <BellIcon className="size-7 text-energy" />
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <DeviceCard vm={vm} />
        <EventsCard vm={vm} />
      </div>
    </div>
  );
}
