import { useTranslation } from "next-i18next/pages";
import type { Ctp } from "@/models/domain/types";
import { pick } from "@/models/rules/localize";
import { useContentLang } from "./useContentLang";

/**
 * Nomes dos CTPs. Os 6 tipos do lançamento seguem traduzidos pelos arquivos de idioma (o espanhol
 * tem nomes próprios); os cadastrados depois usam o nome do cadastro (português ou inglês).
 */
export function useCtpNames() {
  const { t, i18n } = useTranslation("common");
  const lang = useContentLang();
  const typeName = (type: { code: string; name?: string; nameEn?: string | null }) =>
    i18n.exists(`common:ctp.${type.code}`) ? t(`ctp.${type.code}`) : type.name ? pick(type.name, type.nameEn, lang) : type.code;
  const ctpTypeName = (ctp: Pick<Ctp, "type" | "typeName" | "typeNameEn">) =>
    typeName({ code: ctp.type, name: ctp.typeName, nameEn: ctp.typeNameEn });
  return {
    typeName,
    ctpTypeName,
    /** "Fúria · Brilhante". */
    ctpName: (ctp: Pick<Ctp, "type" | "quality" | "typeName" | "typeNameEn">) => `${ctpTypeName(ctp)} · ${t(`quality.${ctp.quality}`)}`,
  };
}
