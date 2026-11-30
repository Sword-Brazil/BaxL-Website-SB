import type { PushPrefs } from "@/models/schemas/push";
import { apiFetch } from "./client";

export interface MegaEvent {
  id: string;
  name: string;
  nameEn: string | null;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  myLeads?: number[];
}

export interface MaintenanceState {
  on: boolean;
  message: string | null;
  until: string | null;
}

type SubscriptionJson = { endpoint: string; keys: { p256dh: string; auth: string } };

export const pushApi = {
  publicKey: () => apiFetch<{ key: string | null }>("/api/push/public-key"),
  prefs: (endpoint: string) => apiFetch<{ prefs: PushPrefs | null }>(`/api/me/push?endpoint=${encodeURIComponent(endpoint)}`),
  subscribe: (sub: SubscriptionJson, locale: string) =>
    apiFetch<{ prefs: PushPrefs }>("/api/me/push", { method: "POST", body: { ...sub, locale } }),
  updatePrefs: (endpoint: string, prefs: Partial<PushPrefs>) =>
    apiFetch<{ prefs: PushPrefs }>("/api/me/push", { method: "PUT", body: { endpoint, prefs } }),
  unsubscribe: (endpoint: string) => apiFetch<void>("/api/me/push", { method: "DELETE", body: { endpoint } }),
  events: () => apiFetch<MegaEvent[]>("/api/events"),
  setReminders: (eventId: string, leads: number[]) =>
    apiFetch<{ leads: number[] }>(`/api/me/reminders/${eventId}`, { method: "PUT", body: { leads } }),
  maintenance: () => apiFetch<MaintenanceState>("/api/maintenance", { cache: "no-store" }),
};
