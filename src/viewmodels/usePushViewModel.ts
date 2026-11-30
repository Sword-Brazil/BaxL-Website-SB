import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "next-i18next/pages";
import { toast } from "sonner";
import { pushApi, type MegaEvent } from "@/models/api/push";
import type { PushPrefs } from "@/models/schemas/push";
import { useNotifyError } from "./useNotify";

/** Chave VAPID (base64url) → bytes, como o PushManager pede. */
function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Situação do aparelho: "unsupported" (navegador sem push), "install" (iPhone/iPad: só funciona
 * com o app instalado na tela de início), "blocked" (a pessoa negou no navegador), "off" ou "on".
 */
export type PushStatus = "loading" | "unsupported" | "install" | "blocked" | "off" | "on";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Notificações externas deste aparelho e os lembretes de mega eventos. */
export function usePushViewModel() {
  const { t } = useTranslation("notifications");
  const { locale } = useRouter();
  const notifyError = useNotifyError();
  const qc = useQueryClient();
  const [status, setStatus] = useState<PushStatus>("loading");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<PushPrefs | null>(null);
  const [busy, setBusy] = useState(false);
  const serverKey = useQuery({ queryKey: ["push-key"], queryFn: pushApi.publicKey, staleTime: Infinity });

  const registration = async () => (await navigator.serviceWorker?.getRegistration("/")) ?? null;

  const refresh = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      return setStatus(isIos() && !isStandalone() ? "install" : "unsupported");
    }
    if (isIos() && !isStandalone()) return setStatus("install");
    if (Notification.permission === "denied") return setStatus("blocked");
    const reg = await registration();
    if (!reg) return setStatus("unsupported");
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return setStatus("off");
    setEndpoint(sub.endpoint);
    const { prefs } = await pushApi.prefs(sub.endpoint).catch(() => ({ prefs: null }));
    // Inscrito no navegador mas não na conta (outra conta, ou apagado): reenvia.
    setPrefs(prefs ?? (await pushApi.subscribe(sub.toJSON() as never, locale ?? "pt-BR")).prefs);
    setStatus("on");
  }, [locale]);

  useEffect(() => {
    // Fora do render: a situação depende de APIs do navegador (permissão, service worker).
    const id = window.setTimeout(() => void refresh().catch(() => setStatus("unsupported")), 0);
    return () => window.clearTimeout(id);
  }, [refresh]);

  const enable = async () => {
    if (!serverKey.data?.key) return toast.error(t("device.notConfigured"));
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "blocked" : "off");
        return;
      }
      const reg = await registration();
      if (!reg) return setStatus("unsupported");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(serverKey.data.key) });
      const saved = await pushApi.subscribe(sub.toJSON() as never, locale ?? "pt-BR");
      setEndpoint(sub.endpoint);
      setPrefs(saved.prefs);
      setStatus("on");
      toast.success(t("device.enabled"));
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const sub = await (await registration())?.pushManager.getSubscription();
      if (sub) {
        await pushApi.unsubscribe(sub.endpoint).catch(() => undefined);
        await sub.unsubscribe();
      }
      setEndpoint(null);
      setPrefs(null);
      setStatus("off");
      toast.success(t("device.disabled"));
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const setPref = async (kind: keyof PushPrefs, value: boolean) => {
    if (!endpoint || !prefs) return;
    setPrefs({ ...prefs, [kind]: value });
    try {
      setPrefs((await pushApi.updatePrefs(endpoint, { [kind]: value })).prefs);
    } catch (e) {
      setPrefs(prefs);
      notifyError(e);
    }
  };

  const events = useQuery({ queryKey: ["events"], queryFn: pushApi.events });
  const reminders = useMutation({
    mutationFn: ({ id, leads }: { id: string; leads: number[] }) => pushApi.setReminders(id, leads),
    onSuccess: ({ leads }, { id }) => {
      qc.setQueryData<MegaEvent[]>(["events"], (list) => list?.map((e) => (e.id === id ? { ...e, myLeads: leads } : e)));
      toast.success(leads.length ? t("events.saved") : t("events.removed"));
    },
    onError: (e: Error) => notifyError(e),
  });

  return {
    status,
    busy,
    configured: serverKey.data ? !!serverKey.data.key : true,
    prefs,
    enable,
    disable,
    setPref,
    events: events.data ?? [],
    eventsLoading: events.isLoading,
    eventsError: events.isError,
    retryEvents: events.refetch,
    /** Liga/desliga uma antecedência do lembrete do evento. */
    toggleLead: (event: MegaEvent, lead: number) => {
      const current = event.myLeads ?? [];
      const leads = current.includes(lead) ? current.filter((l) => l !== lead) : [...current, lead];
      reminders.mutate({ id: event.id, leads });
    },
    savingEventId: reminders.isPending ? reminders.variables?.id : null,
  };
}
