// Textos das notificações externas, no idioma do aparelho que se inscreveu. Ficam aqui (e não nos
// arquivos de tradução da interface) porque são montados no servidor, na hora do envio.

export type PushLocale = "pt-BR" | "en" | "es";

export interface PushPayload {
  title: string;
  body: string;
  /** Página que abre ao tocar na notificação. */
  url: string;
  /** Notificações com a mesma tag se substituem no aparelho. */
  tag: string;
}

export const pushLocale = (locale: string | null | undefined): PushLocale => (locale === "en" || locale === "es" ? locale : "pt-BR");

/** Antecedências que o jogador pode escolher para o lembrete de um evento (minutos). */
export const REMINDER_LEADS = [0, 15, 60, 1440] as const;
export type ReminderLead = (typeof REMINDER_LEADS)[number];

const lead = (minutes: number, l: PushLocale) => {
  if (minutes === 0) return { "pt-BR": "começa agora", en: "starts now", es: "empieza ahora" }[l];
  if (minutes < 60) return { "pt-BR": `começa em ${minutes} min`, en: `starts in ${minutes} min`, es: `empieza en ${minutes} min` }[l];
  if (minutes < 1440) {
    const h = minutes / 60;
    return { "pt-BR": `começa em ${h} h`, en: `starts in ${h} h`, es: `empieza en ${h} h` }[l];
  }
  const d = minutes / 1440;
  return {
    "pt-BR": d === 1 ? "começa amanhã" : `começa em ${d} dias`,
    en: d === 1 ? "starts tomorrow" : `starts in ${d} days`,
    es: d === 1 ? "empieza mañana" : `empieza en ${d} días`,
  }[l];
};

export function eventReminderPush(event: { id: string; name: string; nameEn: string | null }, leadMinutes: number, l: PushLocale): PushPayload {
  const name = l === "pt-BR" || !event.nameEn ? event.name : event.nameEn;
  return { title: name, body: `${name} ${lead(leadMinutes, l)}.`, url: "/notificacoes", tag: `event-${event.id}-${leadMinutes}` };
}

/** "BAX 5, BAL 12 e BAI": os lugares cujas Metas mudaram (BAL_FREE = BAL modo livre). */
export function metaUpdatedPush(codes: string[], l: PushLocale): PushPayload {
  const and = { "pt-BR": "e", en: "and", es: "y" }[l];
  const free = { "pt-BR": "BAL livre", en: "free BAL", es: "BAL libre" }[l];
  const places = codes.map((c) => (c === "BAL_FREE" ? free : c));
  const list = places.length < 2 ? (places[0] ?? "") : `${places.slice(0, -1).join(", ")} ${and} ${places[places.length - 1]}`;
  return {
    title: { "pt-BR": "Meta atualizada", en: "Meta updated", es: "Meta actualizada" }[l],
    body: { "pt-BR": `Mudou a Meta de: ${list}.`, en: `The Meta changed for: ${list}.`, es: `Cambió la Meta de: ${list}.` }[l],
    url: "/",
    tag: "meta-updated",
  };
}

export function maintenancePush(on: boolean, message: string | null, until: Date | null, l: PushLocale): PushPayload {
  if (!on) {
    return {
      title: { "pt-BR": "Site de volta", en: "Site is back", es: "El sitio volvió" }[l],
      body: { "pt-BR": "A manutenção terminou: já pode usar o site.", en: "Maintenance is over: you can use the site again.", es: "El mantenimiento terminó: ya puedes usar el sitio." }[l],
      url: "/",
      tag: "maintenance",
    };
  }
  const time = until
    ? until.toLocaleString(l, { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : null;
  const base = message?.trim() || { "pt-BR": "O site vai ficar em manutenção.", en: "The site will be under maintenance.", es: "El sitio estará en mantenimiento." }[l];
  const back = time ? { "pt-BR": ` Previsão de volta: ${time}.`, en: ` Expected back: ${time}.`, es: ` Vuelve aprox.: ${time}.` }[l] : "";
  return { title: { "pt-BR": "Site em manutenção", en: "Site under maintenance", es: "Sitio en mantenimiento" }[l], body: base + back, url: "/", tag: "maintenance" };
}
