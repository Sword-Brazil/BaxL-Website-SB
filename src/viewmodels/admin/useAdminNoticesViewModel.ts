import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "next-i18next/pages";
import { toast } from "sonner";
import { adminApi } from "@/models/api/admin";
import type { MegaEvent } from "@/models/api/push";
import type { MaintenanceInput, MegaEventInput } from "@/models/schemas/push";
import { useNotifyError } from "@/viewmodels/useNotify";

/** "Avisar jogadores": o que mudou nas Metas desde o último aviso e o envio. */
export function useMetaNotifyViewModel() {
  const { t } = useTranslation("admin");
  const notifyError = useNotifyError();
  const qc = useQueryClient();
  const pending = useQuery({ queryKey: ["admin-meta-notify"], queryFn: adminApi.pendingMeta, refetchOnWindowFocus: true });
  const notify = useMutation({
    mutationFn: adminApi.notifyMeta,
    onSuccess: ({ sent }) => {
      qc.invalidateQueries({ queryKey: ["admin-meta-notify"] });
      toast.success(t("notices.meta.sent", { count: sent }));
    },
    onError: (e: Error) => notifyError(e),
  });
  return { places: pending.data?.places ?? [], notify: () => notify.mutate(), isSending: notify.isPending };
}

/** Modo manutenção e mega eventos (admin). */
export function useAdminNoticesViewModel() {
  const { t } = useTranslation("admin");
  const notifyError = useNotifyError();
  const qc = useQueryClient();

  const maintenance = useQuery({ queryKey: ["admin-maintenance"], queryFn: adminApi.getMaintenance });
  const saveMaintenance = useMutation({
    mutationFn: (input: MaintenanceInput) => adminApi.setMaintenance(input),
    onSuccess: (state) => {
      qc.setQueryData(["admin-maintenance"], state);
      qc.invalidateQueries({ queryKey: ["maintenance"] });
      toast.success(state.on ? t("notices.maintenance.turnedOn") : t("notices.maintenance.turnedOff"));
    },
    onError: (e: Error) => notifyError(e),
  });

  const events = useQuery({ queryKey: ["admin-events"], queryFn: adminApi.listEvents });
  const invalidateEvents = () => {
    qc.invalidateQueries({ queryKey: ["admin-events"] });
    qc.invalidateQueries({ queryKey: ["events"] });
  };
  const saveEvent = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: MegaEventInput }) => (id ? adminApi.updateEvent(id, input) : adminApi.createEvent(input)),
    onSuccess: () => {
      invalidateEvents();
      toast.success(t("common.saved"));
    },
    onError: (e: Error) => notifyError(e),
  });
  const deleteEvent = useMutation({
    mutationFn: (id: string) => adminApi.deleteEvent(id),
    onSuccess: () => {
      invalidateEvents();
      toast.success(t("notices.events.deleted"));
    },
    onError: (e: Error) => notifyError(e),
  });

  return {
    maintenance: maintenance.data ?? null,
    maintenanceLoading: maintenance.isLoading,
    saveMaintenance: (input: MaintenanceInput) => saveMaintenance.mutateAsync(input),
    isSavingMaintenance: saveMaintenance.isPending,
    events: events.data ?? ([] as MegaEvent[]),
    eventsLoading: events.isLoading,
    eventsError: events.isError,
    retryEvents: events.refetch,
    saveEvent: (input: MegaEventInput, id?: string) => saveEvent.mutateAsync({ id, input }),
    isSavingEvent: saveEvent.isPending,
    deleteEvent: (id: string) => deleteEvent.mutate(id),
  };
}
