import type * as React from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ctpColor } from "@/models/domain/ctpColors";
import type { Ctp } from "@/models/domain/types";
import { useCtpNames } from "@/viewmodels/useCtpNames";
import { CtpQualityFx } from "./CtpQualityFx";

/** Ícone compacto de CTP com tooltip. O anel tem a cor exata do CTP (tipo × qualidade). */
export function CtpBadge({
  ctp,
  size = "sm",
  className,
}: {
  ctp: Ctp | null;
  /** "slot"/"slotLg": nos cards de personagem, menor no celular para não cobrir o retrato. */
  size?: "xs" | "sm" | "md" | "lg" | "slot" | "slotLg";
  className?: string;
}) {
  const { ctpTypeName, ctpName } = useCtpNames();
  if (!ctp) return null;
  const name = ctpTypeName(ctp);
  const label = ctpName(ctp);
  const dim = { xs: "size-5", sm: "size-6", md: "size-8", lg: "size-9", slot: "size-6 sm:size-8", slotLg: "size-7 sm:size-9" }[size];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex shrink-0", className)} aria-label={label} role="img">
          <Avatar
            className={cn(dim, "isolate bg-card ring-2 after:hidden")}
            style={{ "--tw-ring-color": ctpColor(ctp) } as React.CSSProperties}
          >
            <AvatarImage src={ctp.imagePath} alt="" loading="lazy" decoding="async" className="object-contain p-px" />
            <AvatarFallback className="bg-secondary font-heading text-[0.55rem] leading-none">{name.slice(0, 2)}</AvatarFallback>
            <CtpQualityFx quality={ctp.quality} color={ctpColor(ctp)} className="inset-px" />
          </Avatar>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
