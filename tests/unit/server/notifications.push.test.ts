import type { NextApiRequest, NextApiResponse } from "next";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PushPayload } from "@/models/rules/pushMessages";
import { prisma } from "@/server/db";
import { HttpError } from "@/server/http";
import { listEvents, saveEvent, sendDueReminders, setReminders } from "@/server/services/eventService";
import {
  assertNotInMaintenance,
  notifyMetaChanges,
  pendingMetaChanges,
  setMaintenance,
} from "@/server/services/maintenanceService";
import { sendPush, setPushSender, subscribe, updatePrefs, vapidSubject } from "@/server/services/pushService";
import { createAgent, createMetaTeam, createUser, ctpId, dayId, seedBase } from "./fixtures";
import { deleteMetaTeam, saveMetaTeam } from "@/server/services/metaTeamService";

type Sent = { endpoint: string; payload: PushPayload };
let sent: Sent[];
let gone: Set<string>;

const device = (n: string, locale = "pt-BR") => ({
  endpoint: `https://push.example.com/${n}`,
  keys: { p256dh: `p-${n}`, auth: `a-${n}` },
  locale,
});

beforeEach(async () => {
  sent = [];
  gone = new Set();
  setPushSender(async (sub, payload) => {
    if (gone.has(sub.endpoint)) throw Object.assign(new Error("gone"), { statusCode: 410 });
    sent.push({ endpoint: sub.endpoint, payload });
  });
  await prisma.settings.create({ data: { id: 1, cycleAnchor: new Date("2026-10-22T15:00:00Z"), metaNotifiedAt: new Date("2026-11-01T00:00:00Z") } });
});
afterEach(() => setPushSender(null));

describe("notificações externas", () => {
  it("só vai para quem quer o tipo, no idioma do aparelho; aparelho que sumiu sai da lista", async () => {
    const a = await createUser("USER", "ana");
    const b = await createUser("USER", "bia");
    await subscribe(a.id, device("a1"));
    await subscribe(b.id, { ...device("b1", "en"), prefs: { meta: false } });
    await subscribe(b.id, device("b2", "es"));
    gone.add("https://push.example.com/b2");

    expect(await sendPush("meta", (l) => ({ title: l, body: "", url: "/", tag: "t" }))).toBe(1);
    expect(sent.map((s) => [s.endpoint, s.payload.title])).toEqual([["https://push.example.com/a1", "pt-BR"]]);
    expect(await prisma.pushSubscription.count()).toBe(2);

    await updatePrefs(b.id, "https://push.example.com/b1", { meta: true });
    sent = [];
    await sendPush("meta", (l) => ({ title: l, body: "", url: "/", tag: "t" }));
    expect(sent.map((s) => s.payload.title).sort()).toEqual(["en", "pt-BR"]);
  });

  it("lembrete de evento sai uma vez, na antecedência escolhida, só para quem pediu", async () => {
    const a = await createUser("USER", "ana");
    const b = await createUser("USER", "bia");
    await subscribe(a.id, device("a1"));
    await subscribe(b.id, device("b1"));
    const ev = await saveEvent({ name: "Mega evento", nameEn: "Mega event", startsAt: "2026-12-01T18:00:00.000Z" });
    await setReminders(a.id, ev.id, [60, 0]);

    expect(await sendDueReminders(new Date("2026-12-01T16:59:00Z"))).toBe(0);
    expect(await sendDueReminders(new Date("2026-12-01T17:01:00Z"))).toBe(1);
    expect(await sendDueReminders(new Date("2026-12-01T17:06:00Z"))).toBe(0);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ endpoint: "https://push.example.com/a1", payload: { title: "Mega evento", body: "Mega evento começa em 1 h." } });
    expect(await sendDueReminders(new Date("2026-12-01T18:00:00Z"))).toBe(1);

    const [listed] = await listEvents(a.id, new Date("2026-11-30T00:00:00Z"));
    expect(listed.myLeads).toEqual([0, 60]);
    expect((await listEvents(b.id, new Date("2026-11-30T00:00:00Z")))[0].myLeads).toEqual([]);
  });

  it("lembrete atrasado mais de 1 h não sai; mudar o horário do evento volta a valer", async () => {
    const a = await createUser("USER", "ana");
    await subscribe(a.id, device("a1"));
    const ev = await saveEvent({ name: "Evento", startsAt: "2026-12-01T18:00:00.000Z" });
    await setReminders(a.id, ev.id, [15]);
    expect(await sendDueReminders(new Date("2026-12-01T20:00:00Z"))).toBe(0);
    await saveEvent({ name: "Evento", startsAt: "2026-12-02T18:00:00.000Z" }, ev.id);
    expect(await sendDueReminders(new Date("2026-12-02T17:46:00Z"))).toBe(1);
  });

  it("Avisar jogadores lista os dias com Meta alterada desde o último aviso e zera a lista", async () => {
    await seedBase();
    const a = await createUser("USER", "ana");
    await subscribe(a.id, device("a1"));
    const u = await Promise.all(["x", "y", "z"].map(async (s) => (await createAgent(s)).uniform.id));
    await createMetaTeam({ scope: "DAY", battleDayId: await dayId("BAL", 12), uniformIds: [u[0], u[1], u[2]] });
    await createMetaTeam({ scope: "DAY", battleDayId: await dayId("BAX", 5), uniformIds: [u[0], u[1], u[2]] });
    await createMetaTeam({ scope: "BAI", uniformIds: [u[0], u[1], u[2]] });

    expect(await pendingMetaChanges()).toEqual(["BAX 5", "BAL 12", "BAI"]);
    expect(await notifyMetaChanges()).toMatchObject({ places: ["BAX 5", "BAL 12", "BAI"], sent: 1 });
    expect(sent[0].payload.body).toBe("Mudou a Meta de: BAX 5, BAL 12 e BAI.");
    expect(await pendingMetaChanges()).toEqual([]);
    await expect(notifyMetaChanges()).rejects.toMatchObject({ status: 400 });
  });

  it("Avisar jogadores também pega equipe apagada e CTP trocado em equipes de outros dias", async () => {
    await seedBase();
    // Sem a cópia entre dias livres: cada dia só muda quando é salvo.
    await prisma.settings.update({ where: { id: 1 }, data: { syncFreeDays: false } });
    const admin = await createUser("ADMIN", "adm");
    const u = await Promise.all(["x", "y", "z"].map(async (s) => (await createAgent(s)).uniform.id));
    const base = (mode: "BAX" | "BAL", number: number) => ({
      scope: "DAY" as const,
      mode,
      number,
      isPrimary: true,
      members: (["SOLO", "SUPPORT_1", "SUPPORT_2"] as const).map((slot, i) => ({ slot, uniformId: u[i], ctpSlot: 1 as const })),
    });
    const bax = await saveMetaTeam(base("BAX", 5), admin.id);
    await saveMetaTeam(base("BAL", 12), admin.id);
    await notifyMetaChanges();
    expect(await pendingMetaChanges()).toEqual([]);

    await deleteMetaTeam(bax.id);
    expect(await pendingMetaChanges()).toEqual(["BAX 5"]);

    // CTP 1 do personagem trocado numa equipe de outro dia: o BAL 12 muda sem ser editado.
    const rage = await ctpId("RAGE", "BRILLIANT");
    const b2 = base("BAX", 6);
    await saveMetaTeam({ ...b2, members: b2.members.map((m, i) => (i === 0 ? { ...m, agentCtp1Id: rage } : m)) }, admin.id);
    expect(await pendingMetaChanges()).toEqual(["BAX 5", "BAX 6", "BAL 12"]);
  });

  it("manutenção: avisa ao ligar e ao desligar; bloqueia a API para quem não é admin", async () => {
    const a = await createUser("USER", "ana");
    await subscribe(a.id, device("a1"));
    const req = (url: string) => ({ url, headers: {}, cookies: {} }) as unknown as NextApiRequest;
    const res = { setHeader: () => undefined, getHeader: () => undefined } as unknown as NextApiResponse;

    await assertNotInMaintenance(req("/api/cycle"), res);
    await setMaintenance({ on: true, message: "Atualização grande", until: "2026-12-01T20:00:00.000Z" });
    expect(sent[0].payload).toMatchObject({ title: "Site em manutenção" });
    expect(sent[0].payload.body).toContain("Atualização grande");

    const err = await assertNotInMaintenance(req("/api/cycle"), res).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({ status: 503, code: "MAINTENANCE", message: "Atualização grande" });
    // Login, admin e a própria mensagem continuam abertos.
    await assertNotInMaintenance(req("/api/auth/login"), res);
    await assertNotInMaintenance(req("/api/maintenance"), res);

    await setMaintenance({ on: true, message: "Outra" });
    expect(sent).toHaveLength(1);
    await setMaintenance({ on: false });
    await setMaintenance({ on: true });
    expect(sent[2].payload.body).toBe("Manutenção no sistema iniciada, por favor, aguarde.");
    await setMaintenance({ on: false });
    expect(sent[1].payload).toMatchObject({ title: "Site de volta", body: "Manutenção finalizada." });
    await assertNotInMaintenance(req("/api/cycle"), res);
  });

  it("contato VAPID: e-mail sozinho vira mailto:, https e mailto ficam como estão", () => {
    expect(vapidSubject("adm@exemplo.com")).toBe("mailto:adm@exemplo.com");
    expect(vapidSubject("mailto:adm@exemplo.com")).toBe("mailto:adm@exemplo.com");
    expect(vapidSubject("https://swordbrasil.vercel.app")).toBe("https://swordbrasil.vercel.app");
    expect(vapidSubject(null)).toMatch(/^mailto:/);
  });
});
