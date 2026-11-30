import type { AgentInput, CtpInput, CtpTypeInput } from "@/models/schemas/admin";
import { slugify } from "@/models/rules/slug";
import { prisma } from "@/server/db";
import { HttpError } from "@/server/http";
import { markMetaChanged, placesOfMembers } from "./metaChanges";

const agentData = (input: AgentInput) => ({
  slug: input.slug,
  name: input.name,
  // Ausente = mantém o nome em inglês; vazio = tira.
  ...(input.nameEn !== undefined ? { nameEn: input.nameEn || null } : {}),
  active: input.active ?? true,
});

const uniformData = (u: AgentInput["uniforms"][number]) => ({
  slug: u.slug,
  name: u.name,
  ...(u.nameEn !== undefined ? { nameEn: u.nameEn || null } : {}),
  imagePath: u.imagePath,
  active: u.active ?? true,
  gender: u.gender,
  side: u.side,
  species: u.species,
  attackType: u.attackType,
  ...(u.effects ? { effects: u.effects } : {}),
  ...(u.isMetaStriker !== undefined ? { isMetaStriker: u.isMetaStriker } : {}),
});

async function assertSlugFree(slug: string, exceptId?: string) {
  const other = await prisma.agent.findUnique({ where: { slug } });
  if (other && other.id !== exceptId) throw new HttpError(409, "CONFLICT", "Já existe um agente com esse slug");
}

export async function createAgent(input: AgentInput) {
  await assertSlugFree(input.slug);
  return prisma.agent.create({
    data: {
      ...agentData(input),
      uniforms: {
        create: input.uniforms.map(uniformData),
      },
    },
    include: { uniforms: true },
  });
}

/**
 * Edita o agente e seus uniformes. Uniformes que saírem da lista são desativados
 * (soft delete): nunca apagar o que pode estar referenciado por equipes ou seleções.
 */
export async function updateAgent(id: string, input: AgentInput) {
  const agent = await prisma.agent.findUnique({ where: { id }, include: { uniforms: true } });
  if (!agent) throw new HttpError(404, "NOT_FOUND", "Agente não encontrado");
  await assertSlugFree(input.slug, id);

  const matched = input.uniforms.map((u) => ({
    u,
    existing: agent.uniforms.find((x) => x.id === u.id) ?? agent.uniforms.find((x) => x.slug === u.slug),
  }));
  const renamed = matched.filter(({ u, existing }) => existing && existing.slug !== u.slug).map(({ existing }) => existing!.id);

  return prisma.$transaction(async (tx) => {
    await tx.agent.update({ where: { id }, data: agentData(input) });
    // Trajes que mudam de identificador liberam o antigo antes: renomear um traje para o nome que
    // outro está deixando (ou trocar dois de nome) violaria o slug único por agente no meio do laço.
    for (const uniformId of renamed) {
      await tx.uniform.update({ where: { id: uniformId }, data: { slug: `~${uniformId}` } });
    }
    const keep = new Set<string>();
    for (const { u, existing } of matched) {
      const data = uniformData(u);
      if (existing) {
        await tx.uniform.update({ where: { id: existing.id }, data });
        keep.add(existing.id);
      } else {
        keep.add((await tx.uniform.create({ data: { ...data, agentId: id } })).id);
      }
    }
    await tx.uniform.updateMany({ where: { agentId: id, id: { notIn: [...keep] } }, data: { active: false } });
    return tx.agent.findUniqueOrThrow({ where: { id }, include: { uniforms: true } });
  });
}

/** Código de um tipo novo, a partir do nome ("Foco Total" → "FOCO_TOTAL"). */
export const ctpTypeCode = (name: string) => slugify(name).replace(/-/g, "_").toUpperCase().slice(0, 30);

/** Cria (sem `code`) ou edita um tipo de CTP. O código nasce do nome e não muda depois. */
export async function saveCtpType(input: CtpTypeInput, code?: string) {
  const data = {
    name: input.name,
    nameEn: input.nameEn || null,
    colorNormal: input.colors.NORMAL,
    colorMighty: input.colors.MIGHTY,
    colorBrilliant: input.colors.BRILLIANT,
    active: input.active ?? true,
  };
  if (code) {
    if (!(await prisma.ctpType.findUnique({ where: { code } }))) throw new HttpError(404, "NOT_FOUND", "Tipo de CTP não encontrado");
    return prisma.ctpType.update({ where: { code }, data });
  }
  const newCode = ctpTypeCode(input.name);
  if (!/^[A-Z][A-Z0-9_]{1,29}$/.test(newCode)) throw new HttpError(400, "VALIDATION_ERROR", "Use um nome com letras");
  if (await prisma.ctpType.findUnique({ where: { code: newCode } })) {
    throw new HttpError(409, "CONFLICT", "Já existe um tipo de CTP com esse nome");
  }
  const last = await prisma.ctpType.aggregate({ _max: { position: true } });
  return prisma.ctpType.create({ data: { ...data, code: newCode, position: (last._max.position ?? 0) + 1 } });
}

export async function saveCtp(input: CtpInput, id?: string) {
  if (!(await prisma.ctpType.findUnique({ where: { code: input.type } }))) {
    throw new HttpError(400, "VALIDATION_ERROR", "Tipo de CTP não cadastrado");
  }
  if (id) {
    const existing = await prisma.ctp.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "NOT_FOUND", "CTP não encontrado");
    return prisma.ctp.update({
      where: { id },
      data: { type: input.type, quality: input.quality, imagePath: input.imagePath, active: input.active ?? true },
    });
  }
  return prisma.ctp.upsert({
    where: { type_quality: { type: input.type, quality: input.quality } },
    create: { type: input.type, quality: input.quality, imagePath: input.imagePath, active: input.active ?? true },
    update: { imagePath: input.imagePath, active: input.active ?? true },
  });
}

/**
 * Exclui o CTP de vez. As equipes Meta e as reservas que o recomendavam ficam sem CTP; nos
 * aparelhos dos jogadores, um CTP equipado que não existe mais simplesmente não aparece.
 */
export async function deleteCtp(id: string) {
  if (!(await prisma.ctp.findUnique({ where: { id } }))) throw new HttpError(404, "NOT_FOUND", "CTP não encontrado");
  // As equipes Meta que recomendavam o CTP mudam: entram no próximo "Avisar jogadores".
  await markMetaChanged(prisma, await placesOfMembers(prisma, { ctpId: id }));
  await prisma.$transaction([
    prisma.metaTeamMember.updateMany({ where: { ctpId: id }, data: { ctpId: null } }),
    // Os personagens que tinham o CTP no slot 1 ou 2 da Meta ficam sem ele.
    prisma.agent.updateMany({ where: { metaCtp1Id: id }, data: { metaCtp1Id: null } }),
    prisma.agent.updateMany({ where: { metaCtp2Id: id }, data: { metaCtp2Id: null } }),
    prisma.priorityEntry.updateMany({ where: { ctpId: id }, data: { ctpId: null } }),
    prisma.ctp.delete({ where: { id } }),
  ]);
}
