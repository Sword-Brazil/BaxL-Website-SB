import type { Ctp } from "@/models/domain/types";

/** Tipos dos CTPs da lista, na ordem em que aparecem (o catálogo já vem na ordem do admin). */
export function ctpTypesOf(ctps: Ctp[]): { code: string; name?: string; nameEn?: string | null }[] {
  const seen = new Map<string, { code: string; name?: string; nameEn?: string | null }>();
  for (const c of ctps) if (!seen.has(c.type)) seen.set(c.type, { code: c.type, name: c.typeName, nameEn: c.typeNameEn });
  return [...seen.values()];
}
