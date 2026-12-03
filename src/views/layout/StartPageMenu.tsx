import { useState } from "react";
import { useTranslation } from "next-i18next/pages";
import { HouseIcon } from "lucide-react";
import { DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu";
import { START_PAGES, isStartPage, readStartPage, saveStartPage, type StartPage } from "@/models/rules/startPage";

const KEYS: Record<StartPage, string> = {
  "/": "today",
  "/ciclo": "cycle",
  "/rotacoes": "rotations",
  "/minhas-pontuacoes": "scores",
  "/estatisticas": "stats",
};

/** Item do menu da conta: escolhe a página em que o site abre (salva neste aparelho). */
export function StartPageMenu() {
  const { t } = useTranslation("common");
  // O menu só é montado ao abrir (no cliente), então já dá para ler o que está salvo.
  const [page, setPage] = useState<StartPage>(readStartPage);
  return (
    // Lista dentro do próprio menu (um submenu sairia da tela no celular).
    <DropdownMenuGroup>
      <DropdownMenuLabel className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <HouseIcon className="size-4 text-muted-foreground" aria-hidden />
          {t("startPage.label")}
        </span>
        <span className="text-xs font-normal text-muted-foreground">{t("startPage.hint")}</span>
      </DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={page}
        onValueChange={(value) => {
          if (!isStartPage(value)) return;
          saveStartPage(value);
          setPage(value);
        }}
      >
        {START_PAGES.map((p) => (
          // Fica aberto ao escolher, para a pessoa ver a marcação mudar.
          <DropdownMenuRadioItem key={p} value={p} onSelect={(e) => e.preventDefault()}>
            {t(`startPage.options.${KEYS[p]}`)}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}
