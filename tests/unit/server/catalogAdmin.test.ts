import { describe, expect, it } from "vitest";
import type { AgentInput } from "@/models/schemas/admin";
import { prisma } from "@/server/db";
import { CTP_TYPES } from "@/models/domain/enums";
import { saveCtp, saveCtpType, updateAgent } from "@/server/services/catalogAdminService";
import { getCatalog } from "@/server/services/catalogService";
import { getSeason, setSeason } from "@/server/services/seasonService";
import { createAgent, seedBase } from "./fixtures";

/** O que a tela do catálogo envia ao salvar o agente como está no banco. */
async function inputOf(agentId: string): Promise<AgentInput> {
  const a = await prisma.agent.findUniqueOrThrow({ where: { id: agentId }, include: { uniforms: { orderBy: { slug: "asc" } } } });
  return {
    slug: a.slug,
    name: a.name,
    active: a.active,
    uniforms: a.uniforms.map((u) => ({
      id: u.id,
      slug: u.slug,
      name: u.name,
      imagePath: u.imagePath,
      active: u.active,
      gender: u.gender,
      side: u.side,
      species: u.species,
      attackType: u.attackType,
      effects: u.effects,
    })) as AgentInput["uniforms"],
  };
}

describe("catálogo (admin)", () => {
  it("salva o nome em inglês do agente e do traje; sem o campo, mantém; vazio, tira", async () => {
    const { agent } = await createAgent("wanda");
    const input = await inputOf(agent.id);
    let saved = await updateAgent(agent.id, { ...input, nameEn: "Scarlet Witch", uniforms: [{ ...input.uniforms[0], nameEn: "Default" }] });
    expect([saved.nameEn, saved.uniforms[0].nameEn]).toEqual(["Scarlet Witch", "Default"]);
    saved = await updateAgent(agent.id, input);
    expect([saved.nameEn, saved.uniforms[0].nameEn]).toEqual(["Scarlet Witch", "Default"]);
    saved = await updateAgent(agent.id, { ...input, nameEn: "", uniforms: [{ ...input.uniforms[0], nameEn: "" }] });
    expect([saved.nameEn, saved.uniforms[0].nameEn]).toEqual([null, null]);
  });

  it("renomeia um traje", async () => {
    const { agent } = await createAgent("thor");
    const input = await inputOf(agent.id);
    input.uniforms[0] = { ...input.uniforms[0], name: "Clássico", slug: "classico" };
    const saved = await updateAgent(agent.id, input);
    expect(saved.uniforms.map((u) => [u.slug, u.name])).toEqual([["classico", "Clássico"]]);
  });

  it("marca o traje como Striker meta; sem o campo, a tag fica como está", async () => {
    const { agent } = await createAgent("rocket");
    const input = await inputOf(agent.id);
    input.uniforms[0] = { ...input.uniforms[0], isMetaStriker: true };
    expect((await updateAgent(agent.id, input)).uniforms[0].isMetaStriker).toBe(true);
    expect((await updateAgent(agent.id, await inputOf(agent.id))).uniforms[0].isMetaStriker).toBe(true);
  });

  it("renomeia um traje para o nome que outro está deixando", async () => {
    const { agent } = await createAgent("thor");
    await prisma.uniform.create({ data: { agentId: agent.id, slug: "ragnarok", name: "Ragnarok", imagePath: "" } });
    const input = await inputOf(agent.id); // [padrao, ragnarok]
    const [padrao, ragnarok] = input.uniforms;
    input.uniforms = [
      { ...padrao, slug: "ragnarok", name: "Ragnarok" },
      { ...ragnarok, slug: "ragnarok-2", name: "Ragnarok 2" },
    ];
    const saved = await updateAgent(agent.id, input);
    const byId = new Map(saved.uniforms.map((u) => [u.id, u.slug]));
    expect(byId.get(padrao.id!)).toBe("ragnarok");
    expect(byId.get(ragnarok.id!)).toBe("ragnarok-2");
  });

  it("troca os nomes de dois trajes", async () => {
    const { agent } = await createAgent("thor");
    await prisma.uniform.create({ data: { agentId: agent.id, slug: "ragnarok", name: "Ragnarok", imagePath: "" } });
    const input = await inputOf(agent.id);
    const [a, b] = input.uniforms;
    input.uniforms = [
      { ...a, slug: b.slug, name: b.name },
      { ...b, slug: a.slug, name: a.name },
    ];
    const saved = await updateAgent(agent.id, input);
    expect(saved.uniforms.find((u) => u.id === a.id)?.slug).toBe(b.slug);
    expect(saved.uniforms.find((u) => u.id === b.id)?.slug).toBe(a.slug);
  });

  it("guarda os efeitos de cada traje e mantém os que já tem quando o pedido não os traz", async () => {
    const { agent } = await createAgent("thor");
    const input = await inputOf(agent.id);
    input.uniforms[0] = { ...input.uniforms[0], effects: ["PARALYSIS", "SHOCK"] };
    expect((await updateAgent(agent.id, input)).uniforms[0].effects).toEqual(["PARALYSIS", "SHOCK"]);

    const again = await inputOf(agent.id);
    delete again.uniforms[0].effects;
    const saved = await updateAgent(agent.id, again);
    expect(saved.uniforms[0].effects).toEqual(["PARALYSIS", "SHOCK"]);
  });
});

describe("temporada", () => {
  it("começa em Paralisia e Choque e troca o par inteiro (BAX e BAL juntos)", async () => {
    await prisma.settings.create({ data: { id: 1, cycleAnchor: new Date() } });
    expect(await getSeason()).toEqual({ id: "PARALYSIS_SHOCK", BAX: "PARALYSIS", BAL: "SHOCK" });
    expect(await setSeason({ id: "BURN_FRACTURE" })).toEqual({ id: "BURN_FRACTURE", BAX: "BURN", BAL: "FRACTURE" });
    expect(await setSeason({ id: "SILENCE_TRAP" })).toEqual({ id: "SILENCE_TRAP", BAX: "SILENCE", BAL: "TRAP" });
  });

  it("muda sozinha no Dia 1 de cada ciclo (12h), na ordem Paralisia → Queimadura → Silêncio → Paralisia", async () => {
    // Dia 1 numa quinta, 12h de Brasília (15h UTC).
    await prisma.settings.create({ data: { id: 1, cycleAnchor: new Date("2026-10-22T15:00:00Z") } });
    const at = (iso: string) => getSeason(new Date(iso)).then((s) => s.id);
    await setSeason({ id: "PARALYSIS_SHOCK" }, new Date("2026-10-30T12:00:00Z"));
    expect(await at("2026-11-19T14:59:00Z")).toBe("PARALYSIS_SHOCK"); // Dia 28, antes da virada
    expect(await at("2026-11-19T15:00:00Z")).toBe("BURN_FRACTURE"); // Dia 1 do ciclo seguinte
    expect(await at("2026-12-17T15:00:00Z")).toBe("SILENCE_TRAP");
    expect(await at("2027-01-14T15:00:00Z")).toBe("PARALYSIS_SHOCK");
    // Corrigir no meio do ciclo: as próximas seguem a partir da escolhida.
    await setSeason({ id: "SILENCE_TRAP" }, new Date("2026-11-25T12:00:00Z"));
    expect(await at("2026-12-17T15:00:00Z")).toBe("PARALYSIS_SHOCK");
  });

  it("temporada salva antes da troca automática vale para o ciclo atual", async () => {
    await prisma.settings.create({ data: { id: 1, cycleAnchor: new Date("2026-10-22T15:00:00Z"), season: "BURN_FRACTURE" } });
    expect((await getSeason(new Date("2026-11-26T12:00:00Z"))).id).toBe("BURN_FRACTURE");
    expect((await getSeason(new Date("2026-12-17T15:00:00Z"))).id).toBe("SILENCE_TRAP");
  });
});

describe("tipos de CTP", () => {
  const colors = { NORMAL: "#AAAAAA", MIGHTY: "#777777", BRILLIANT: "#333333" };

  it("o admin cadastra um tipo novo; os CTPs dele saem no catálogo com a cor e o nome do tipo", async () => {
    await seedBase();
    const type = await saveCtpType({ name: "Foco Total", nameEn: "Full Focus", colors });
    expect(type).toMatchObject({ code: "FOCO_TOTAL", position: CTP_TYPES.length + 1 });
    await saveCtp({ type: "FOCO_TOTAL", quality: "MIGHTY", imagePath: "/uploads/foco.png" });

    const catalog = await getCatalog();
    expect(catalog.ctpTypes.map((t) => t.code).at(-1)).toBe("FOCO_TOTAL");
    expect(catalog.ctps.at(-1)).toMatchObject({ type: "FOCO_TOTAL", color: "#777777", typeName: "Foco Total", typeNameEn: "Full Focus" });

    await saveCtpType({ name: "Foco", colors: { ...colors, MIGHTY: "#123456" }, active: false }, "FOCO_TOTAL");
    expect((await getCatalog()).ctps.at(-1)).toMatchObject({ type: "FOCO_TOTAL", color: "#123456", typeName: "Foco" });
  });

  it("recusa nome repetido e CTP de tipo não cadastrado", async () => {
    await seedBase();
    await expect(saveCtpType({ name: "Rage", colors })).rejects.toMatchObject({ status: 409 });
    await expect(saveCtp({ type: "NAO_EXISTE", quality: "NORMAL", imagePath: "" })).rejects.toMatchObject({ status: 400 });
  });
});
