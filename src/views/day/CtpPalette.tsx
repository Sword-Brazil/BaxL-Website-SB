import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Ctp } from "@/models/domain/types";
import { ctpTypesOf } from "@/models/rules/ctpTypes";
import { useCtpNames } from "@/viewmodels/useCtpNames";
import { CtpBadge } from "@/views/shared/CtpBadge";

function PaletteItem({ ctp, armed, onArm, idPrefix }: { ctp: Ctp; armed: boolean; onArm: (id: string) => void; idPrefix: string }) {
  const { ctpName } = useCtpNames();
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `${idPrefix}:${ctp.id}`, data: { ctpId: ctp.id } });
  const label = ctpName(ctp);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={setNodeRef}
          {...listeners}
          {...attributes}
          type="button"
          variant="outline"
          size="icon-touch"
          aria-pressed={armed}
          aria-label={label}
          onClick={() => onArm(ctp.id)}
          className={cn(
            "cursor-grab touch-none active:cursor-grabbing",
            armed && "border-energy bg-energy/15 ring-2 ring-energy/60",
            isDragging && "opacity-40",
          )}
        >
          <CtpBadge ctp={ctp} size="md" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Paleta de CTPs PVE (cada tipo × 3 qualidades) só com ícones, para caber em qualquer largura:
 * arrastar até um personagem, ou tocar para "armar" e depois tocar no personagem. Usada no PC;
 * no celular, cada personagem abre o CtpPicker.
 */
export function CtpPalette({
  ctps,
  armedCtp,
  onArm,
  idPrefix,
  className,
}: {
  ctps: Ctp[];
  armedCtp: string | null;
  onArm: (ctpId: string) => void;
  /** Prefixo dos ids de arraste: a paleta pode aparecer em dois lugares ao mesmo tempo. */
  idPrefix: string;
  className?: string;
}) {
  const { typeName } = useCtpNames();
  const group = (type: string) =>
    ctps
      .filter((c) => c.type === type)
      .map((ctp) => <PaletteItem key={ctp.id} ctp={ctp} armed={armedCtp === ctp.id} onArm={onArm} idPrefix={idPrefix} />);

  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5", className)}>
      {ctpTypesOf(ctps).map((type) => (
        <div key={type.code} className="contents">
          <span className="truncate font-heading text-xs tracking-wider text-muted-foreground uppercase">{typeName(type)}</span>
          <div className="flex gap-1">{group(type.code)}</div>
        </div>
      ))}
    </div>
  );
}
