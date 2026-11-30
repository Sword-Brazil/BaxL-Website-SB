import { z } from "zod";
import { REMINDER_LEADS } from "@/models/rules/pushMessages";

/** Tipos de notificação que o jogador escolhe receber em cada aparelho. */
export const PushPrefsSchema = z.object({ events: z.boolean(), meta: z.boolean(), maintenance: z.boolean() });
export type PushPrefs = z.infer<typeof PushPrefsSchema>;

const endpointSchema = z.url({ protocol: /^https$/ }).max(1000);

/** O que o navegador entrega ao aceitar notificações (PushSubscription.toJSON()), mais o idioma. */
export const PushSubscribeSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  locale: z.string().max(10).optional(),
  prefs: PushPrefsSchema.partial().optional(),
});
export type PushSubscribeInput = z.infer<typeof PushSubscribeSchema>;

export const PushPrefsUpdateSchema = z.object({ endpoint: endpointSchema, prefs: PushPrefsSchema.partial() });
export const PushEndpointSchema = z.object({ endpoint: endpointSchema });

/** Mega evento (admin): fim opcional e depois do início. */
export const MegaEventSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    nameEn: z.string().trim().max(80).optional().nullable(),
    description: z.string().trim().max(500).optional().nullable(),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }).optional().nullable(),
  })
  .refine((e) => !e.endsAt || Date.parse(e.endsAt) > Date.parse(e.startsAt), { message: "O fim precisa ser depois do início", path: ["endsAt"] });
export type MegaEventInput = z.infer<typeof MegaEventSchema>;

/** Antecedências do lembrete que o jogador quer para um evento (vazio = sem lembrete). */
export const EventRemindersSchema = z.object({
  leads: z
    .array(z.number().int().refine((l) => (REMINDER_LEADS as readonly number[]).includes(l)))
    .max(REMINDER_LEADS.length)
    .refine((ls) => new Set(ls).size === ls.length),
});

/** Modo manutenção (admin): mensagem e previsão de volta opcionais. */
export const MaintenanceSchema = z.object({
  on: z.boolean(),
  message: z.string().trim().max(300).optional().nullable(),
  until: z.iso.datetime({ offset: true }).optional().nullable(),
});
export type MaintenanceInput = z.infer<typeof MaintenanceSchema>;
