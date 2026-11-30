import { useState } from "react";
import { createPortal } from "react-dom";
import { DragOverlay, useDraggable } from "@dnd-kit/core";
import { useTranslation } from "next-i18next/pages";
import { SearchIcon, ZapIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { searchNames, type UniformRef } from "@/viewmodels/useCatalogViewModel";

/** Dados do arraste de um Striker: quem solta lê `strikerUniformId`. */
export interface StrikerDragData {
  strikerUniformId: string;
}

function PaletteItem({ item, idPrefix }: { item: UniformRef; idPrefix: string }) {
  const data: StrikerDragData = { strikerUniformId: item.uniform.id };
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `${idPrefix}:${item.uniform.id}`, data });
  const name = item.uniform.name === item.agent.name ? item.agent.name : `${item.agent.name} (${item.uniform.name})`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          type="button"
          aria-label={name}
          className={cn(
            "cursor-grab touch-none rounded-full ring-2 ring-spark/40 transition hover:ring-spark active:cursor-grabbing",
            isDragging && "opacity-40",
          )}
        >
          <Avatar className="size-10">
            <AvatarImage src={item.uniform.portrait || undefined} alt="" loading="lazy" decoding="async" className="object-cover" />
            <AvatarFallback className="text-[0.6rem]">{item.agent.name.slice(0, 2)}</AvatarFallback>
          </Avatar>
        </button>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Strikers para arrastar até um personagem da equipe (no PC). Com muitos, aparece a busca. Quem usa
 * envolve num DndContext e trata o `strikerUniformId` ao soltar.
 */
export function StrikerPalette({ options, idPrefix, className }: { options: UniformRef[]; idPrefix: string; className?: string }) {
  const { t } = useTranslation("common");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? options.filter((o) => [...searchNames(o.agent), ...searchNames(o.uniform)].some((n) => n.toLowerCase().includes(q))) : options;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {options.length > 12 && (
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("strikerPalette.search")}
            aria-label={t("strikerPalette.search")}
            className="h-8 pl-8 text-sm"
          />
        </div>
      )}
      <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto p-1">
        {shown.map((item) => (
          <PaletteItem key={item.uniform.id} item={item} idPrefix={idPrefix} />
        ))}
        {shown.length === 0 && <p className="text-xs text-muted-foreground">{t("strikerPalette.none")}</p>}
      </div>
    </div>
  );
}

/**
 * Foto do Striker que acompanha o ponteiro. Vai para o body: dentro de uma janela (Dialog, que usa
 * transform) a posição fixa do arraste sairia deslocada.
 */
export function StrikerDragOverlay({ item }: { item: UniformRef | null }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <DragOverlay zIndex={80}>
      {item ? (
        <div className="relative rotate-6 rounded-full shadow-xl ring-4 ring-spark">
          <Avatar className="size-14">
            <AvatarImage src={item.uniform.portrait || undefined} alt="" className="object-cover" />
            <AvatarFallback>{item.agent.name.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-spark text-background ring-2 ring-card">
            <ZapIcon className="size-3" />
          </span>
        </div>
      ) : null}
    </DragOverlay>,
    document.body,
  );
}
