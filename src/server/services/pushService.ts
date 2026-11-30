import webpush from "web-push";
import { pushLocale, type PushLocale, type PushPayload } from "@/models/rules/pushMessages";
import type { PushPrefs, PushSubscribeInput } from "@/models/schemas/push";
import { prisma } from "@/server/db";
import { HttpError } from "@/server/http";

/** Tipo de aviso: só vai para os aparelhos que querem esse tipo. */
export type PushKind = "events" | "meta" | "maintenance";
const PREF: Record<PushKind, "wantsEvents" | "wantsMeta" | "wantsMaintenance"> = {
  events: "wantsEvents",
  meta: "wantsMeta",
  maintenance: "wantsMaintenance",
};

/**
 * Chaves VAPID (variáveis de ambiente da Vercel): sem elas o site funciona, só não envia
 * notificações. Gerar com `npx web-push generate-vapid-keys`.
 */
/** Valor da variável sem espaços nem aspas coladas junto (erro comum ao cadastrar na Vercel). */
const envValue = (name: string) => process.env[name]?.trim().replace(/^["']|["']$/g, "") || null;

/** Contato exigido pelo push: "mailto:..." ou "https://..."; um e-mail sozinho vira "mailto:". */
export function vapidSubject(raw: string | null): string {
  if (!raw) return "mailto:admin@swordbrasil.app";
  return /^(mailto:|https:\/\/)/i.test(raw) ? raw : `mailto:${raw}`;
}

/** Chave pública para o navegador; null quando o envio não está configurado (ou a chave é inválida). */
export function pushPublicKey(): string | null {
  return ensureConfigured() ? envValue("VAPID_PUBLIC_KEY") : null;
}

let configured: boolean | null = null;
function ensureConfigured(): boolean {
  if (configured !== null) return configured;
  const publicKey = envValue("VAPID_PUBLIC_KEY");
  const privateKey = envValue("VAPID_PRIVATE_KEY");
  configured = !!(publicKey && privateKey);
  if (configured) {
    try {
      webpush.setVapidDetails(vapidSubject(envValue("VAPID_SUBJECT")), publicKey!, privateKey!);
    } catch (e) {
      // Chave ou contato inválidos: o site segue funcionando, só não envia (e avisa no log).
      console.error("push: VAPID inválido", e instanceof Error ? e.message : e);
      configured = false;
    }
  }
  return configured;
}

/** Envio de verdade; os testes trocam por um falso. */
export type PushSender = (sub: { endpoint: string; p256dh: string; auth: string }, payload: PushPayload) => Promise<void>;
let sender: PushSender = async (sub, payload) => {
  await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), {
    TTL: 60 * 60 * 12,
  });
};
export const setPushSender = (fn: PushSender | null) => {
  sender = fn ?? sender;
  configured = fn ? true : null;
};

/** Grava (ou atualiza) o aparelho do usuário. Um aparelho que troca de conta passa para a nova. */
export async function subscribe(userId: string, input: PushSubscribeInput) {
  const data = {
    userId,
    p256dh: input.keys.p256dh,
    auth: input.keys.auth,
    locale: pushLocale(input.locale),
    ...prefsData(input.prefs),
  };
  const row = await prisma.pushSubscription.upsert({ where: { endpoint: input.endpoint }, create: { endpoint: input.endpoint, ...data }, update: data });
  return toPrefs(row);
}

const prefsData = (p?: Partial<PushPrefs>) => ({
  ...(p?.events !== undefined ? { wantsEvents: p.events } : {}),
  ...(p?.meta !== undefined ? { wantsMeta: p.meta } : {}),
  ...(p?.maintenance !== undefined ? { wantsMaintenance: p.maintenance } : {}),
});
const toPrefs = (r: { wantsEvents: boolean; wantsMeta: boolean; wantsMaintenance: boolean }): PushPrefs => ({
  events: r.wantsEvents,
  meta: r.wantsMeta,
  maintenance: r.wantsMaintenance,
});

/** Preferências deste aparelho (só do próprio usuário); null = aparelho não inscrito. */
export async function getPrefs(userId: string, endpoint: string): Promise<PushPrefs | null> {
  const row = await prisma.pushSubscription.findUnique({ where: { endpoint } });
  return row && row.userId === userId ? toPrefs(row) : null;
}

export async function updatePrefs(userId: string, endpoint: string, prefs: Partial<PushPrefs>) {
  const row = await prisma.pushSubscription.findUnique({ where: { endpoint } });
  if (!row || row.userId !== userId) throw new HttpError(404, "NOT_FOUND", "Aparelho sem notificações ativadas");
  return toPrefs(await prisma.pushSubscription.update({ where: { endpoint }, data: prefsData(prefs) }));
}

export async function unsubscribe(userId: string, endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
}

/**
 * Envia para os aparelhos que querem o tipo (de alguns usuários, ou de todos). Aparelho que o
 * serviço de push diz que não existe mais (404/410) sai da lista. Devolve quantos receberam.
 */
export async function sendPush(kind: PushKind, build: (locale: PushLocale) => PushPayload, userIds?: string[]): Promise<number> {
  if (!ensureConfigured()) return 0;
  const subs = await prisma.pushSubscription.findMany({
    where: { [PREF[kind]]: true, ...(userIds ? { userId: { in: userIds } } : {}) },
  });
  let sent = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sender(sub, build(pushLocale(sub.locale)));
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
        else console.error("push", status ?? e);
      }
    }),
  );
  return sent;
}
