import { useState } from "react";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next/pages";
import { BellRingIcon, CalendarPlusIcon, HammerIcon, PencilIcon, Trash2Icon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { MegaEvent } from "@/models/api/push";
import { BRT_TIME_ZONE } from "@/models/rules/battleClock";
import { useAdminNoticesViewModel, useMetaNotifyViewModel } from "@/viewmodels/admin/useAdminNoticesViewModel";
import { QueryState } from "@/views/shared/QueryState";

// Os horários são digitados no horário de Brasília (UTC−3, sem horário de verão).
const BRT_OFFSET_MS = 3 * 3600 * 1000;
const toInput = (iso: string | null | undefined) => (iso ? new Date(Date.parse(iso) - BRT_OFFSET_MS).toISOString().slice(0, 16) : "");
const fromInput = (value: string) => (value ? new Date(`${value}:00-03:00`).toISOString() : null);

/** "BAX 5, BAL 12, BAI": o que mudou nas Metas desde o último aviso, e o botão de avisar. */
export function MetaNotifyCard({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation("admin");
  const vm = useMetaNotifyViewModel();
  const label = (p: string) => (p === "BAL_FREE" ? t("notices.meta.balFree") : p);
  if (compact && vm.places.length === 0) return null;
  return (
    <Card size={compact ? "sm" : undefined} className={cn(compact && "border-spark/40 bg-spark/5")}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRingIcon className="size-4 text-spark" />
          {t("notices.meta.title")}
        </CardTitle>
        <CardDescription>{vm.places.length ? t("notices.meta.pending", { count: vm.places.length }) : t("notices.meta.none")}</CardDescription>
      </CardHeader>
      {vm.places.length > 0 && (
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1">
            {vm.places.map((p) => (
              <Badge key={p} variant="outline">
                {label(p)}
              </Badge>
            ))}
          </div>
          <Button variant="energy" size="sm" className="self-start" loading={vm.isSending} onClick={vm.notify}>
            <BellRingIcon data-icon="inline-start" />
            {t("notices.meta.button")}
          </Button>
        </CardContent>
      )}
    </Card>
  );
}

/** O formulário recomeça (key) a cada estado salvo: a mensagem e a previsão vêm do servidor. */
function MaintenanceCard({ vm }: { vm: ReturnType<typeof useAdminNoticesViewModel> }) {
  const m = vm.maintenance;
  return <MaintenanceForm key={`${m?.on}|${m?.message}|${m?.until}`} vm={vm} />;
}

function MaintenanceForm({ vm }: { vm: ReturnType<typeof useAdminNoticesViewModel> }) {
  const { t } = useTranslation("admin");
  const [message, setMessage] = useState(vm.maintenance?.message ?? "");
  const [until, setUntil] = useState(toInput(vm.maintenance?.until));
  const on = !!vm.maintenance?.on;
  const save = (next: boolean) => void vm.saveMaintenance({ on: next, message: message || null, until: fromInput(until) }).catch(() => undefined);

  return (
    <Card className={cn(on && "border-destructive/50 bg-destructive/5")}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HammerIcon className={cn("size-4", on ? "text-destructive" : "text-energy")} />
          {t("notices.maintenance.title")}
          {on && <Badge variant="destructive">{t("notices.maintenance.active")}</Badge>}
        </CardTitle>
        <CardDescription>{t("notices.maintenance.text")}</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="maintenance-message">{t("notices.maintenance.message")}</FieldLabel>
            <Textarea
              id="maintenance-message"
              maxLength={300}
              value={message}
              placeholder={t("notices.maintenance.messagePlaceholder")}
              onChange={(e) => setMessage(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="maintenance-until">{t("notices.maintenance.until")}</FieldLabel>
            <Input id="maintenance-until" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} className="w-full sm:w-64" />
            <FieldDescription>{t("notices.brt")}</FieldDescription>
          </Field>
          <div className="flex flex-wrap gap-2">
            {on ? (
              <>
                <Button variant="energy" loading={vm.isSavingMaintenance} onClick={() => save(false)}>
                  {t("notices.maintenance.turnOff")}
                </Button>
                <Button variant="outline" disabled={vm.isSavingMaintenance} onClick={() => save(true)}>
                  {t("notices.maintenance.update")}
                </Button>
              </>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" loading={vm.isSavingMaintenance}>
                    <HammerIcon data-icon="inline-start" />
                    {t("notices.maintenance.turnOn")}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("notices.maintenance.confirmTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>{t("notices.maintenance.confirmText")}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={() => save(true)}>
                      {t("notices.maintenance.turnOn")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}

type EventDraft = { id?: string; name: string; nameEn: string; description: string; startsAt: string; endsAt: string };
const emptyEvent: EventDraft = { name: "", nameEn: "", description: "", startsAt: "", endsAt: "" };

function EventsCard({ vm }: { vm: ReturnType<typeof useAdminNoticesViewModel> }) {
  const { t } = useTranslation("admin");
  const { locale } = useRouter();
  const [draft, setDraft] = useState<EventDraft | null>(null);
  const [now] = useState(() => Date.now());
  const fmt = new Intl.DateTimeFormat(locale, { timeZone: BRT_TIME_ZONE, dateStyle: "short", timeStyle: "short" });
  const edit = (e: MegaEvent) =>
    setDraft({ id: e.id, name: e.name, nameEn: e.nameEn ?? "", description: e.description ?? "", startsAt: toInput(e.startsAt), endsAt: toInput(e.endsAt) });
  const submit = async () => {
    if (!draft) return;
    const startsAt = fromInput(draft.startsAt);
    if (!startsAt) return;
    try {
      await vm.saveEvent(
        { name: draft.name, nameEn: draft.nameEn || null, description: draft.description || null, startsAt, endsAt: fromInput(draft.endsAt) },
        draft.id,
      );
      setDraft(null);
    } catch {
      /* o erro já aparece no aviso */
    }
  };
  const past = (e: MegaEvent) => Date.parse(e.endsAt ?? e.startsAt) < now;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle className="flex items-center gap-2">
            <CalendarPlusIcon className="size-4 text-energy" />
            {t("notices.events.title")}
          </CardTitle>
          <CardDescription>{t("notices.events.text")}</CardDescription>
        </div>
        <Button size="sm" variant="energy" onClick={() => setDraft(emptyEvent)}>
          <CalendarPlusIcon data-icon="inline-start" />
          {t("notices.events.new")}
        </Button>
      </CardHeader>
      <CardContent>
        <QueryState isLoading={vm.eventsLoading} isError={vm.eventsError} retry={vm.retryEvents}>
          {vm.events.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">{t("notices.events.empty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {vm.events.map((e) => (
                <li key={e.id} className={cn("flex flex-wrap items-center gap-2 rounded-lg border p-3", past(e) && "opacity-60")}>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{e.name}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {fmt.format(new Date(e.startsAt))}
                      {e.endsAt && ` → ${fmt.format(new Date(e.endsAt))}`}
                      {past(e) && ` · ${t("notices.events.past")}`}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => edit(e)}>
                    <PencilIcon data-icon="inline-start" />
                    {t("common.edit")}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label={t("notices.events.delete")}>
                        <Trash2Icon className="text-destructive" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t("notices.events.delete")}</AlertDialogTitle>
                        <AlertDialogDescription>{t("notices.events.deleteConfirm", { name: e.name })}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={() => vm.deleteEvent(e.id)}>
                          {t("notices.events.delete")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </CardContent>

      <Dialog open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
        {draft && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{draft.id ? t("notices.events.edit") : t("notices.events.new")}</DialogTitle>
              <DialogDescription>{t("notices.events.dialogHelp")}</DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="event-name">{t("notices.events.name")}</FieldLabel>
                <Input id="event-name" maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <Field>
                <FieldLabel htmlFor="event-name-en">{t("notices.events.nameEn")}</FieldLabel>
                <Input id="event-name-en" maxLength={80} value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} />
              </Field>
              <Field>
                <FieldLabel htmlFor="event-description">{t("notices.events.description")}</FieldLabel>
                <Textarea
                  id="event-description"
                  maxLength={500}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="event-start">{t("notices.events.startsAt")}</FieldLabel>
                  <Input id="event-start" type="datetime-local" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="event-end">{t("notices.events.endsAt")}</FieldLabel>
                  <Input id="event-end" type="datetime-local" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} />
                </Field>
              </div>
              <FieldDescription>{t("notices.brt")}</FieldDescription>
            </FieldGroup>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDraft(null)}>
                {t("common.cancel")}
              </Button>
              <Button variant="energy" disabled={!draft.name.trim() || !draft.startsAt} loading={vm.isSavingEvent} onClick={() => void submit()}>
                {t("common.save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </Card>
  );
}

/** Avisos (admin): "Avisar jogadores" das Metas, modo manutenção e mega eventos. */
export function NoticesAdminView() {
  const vm = useAdminNoticesViewModel();
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <div className="flex flex-col gap-6">
        <MetaNotifyCard />
        <MaintenanceCard vm={vm} />
      </div>
      <EventsCard vm={vm} />
    </div>
  );
}

