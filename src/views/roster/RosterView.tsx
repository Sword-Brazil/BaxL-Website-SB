import { useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useTranslation } from "next-i18next/pages";
import { DownloadIcon, PlusIcon, SearchIcon, SlidersHorizontalIcon, UploadIcon, UsersIcon, XIcon, ZapIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AttributeLabel } from "@/views/shared/AttributeLabel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CRITERION_ATTRIBUTES, CRITERION_VALUES, CTP_QUALITIES } from "@/models/domain/enums";
import type { Agent } from "@/models/domain/types";
import { CTP_SLOTS, type CtpSlot } from "@/models/rules/ctpAssign";
import { useRosterViewModel } from "@/viewmodels/useRosterViewModel";
import { CtpPalette } from "@/views/day/CtpPalette";
import { CtpBadge } from "@/views/shared/CtpBadge";
import { Hint } from "@/views/shared/Hint";
import { CtpDragOverlay } from "@/views/shared/CtpDragOverlay";
import { ResetTeamsOptions } from "@/views/shared/ResetTeamsOptions";
import { CtpPicker } from "@/views/shared/CtpPicker";
import { HelpHint } from "@/views/layout/HelpHint";
import { QueryState } from "@/views/shared/QueryState";
import { useCtpNames } from "@/viewmodels/useCtpNames";

type RosterVm = ReturnType<typeof useRosterViewModel>;

/**
 * Um dos dois CTPs do personagem (alvo de arrastar e soltar e do toque com CTP selecionado). O 1 é
 * o padrão; o 2 é opcional e cada equipe do dia escolhe qual usa.
 */
function RosterCtpSlot({ agent, vm, n, dragging }: { agent: Agent; vm: RosterVm; n: CtpSlot; dragging: boolean }) {
  const { t } = useTranslation(["roster", "common"]);
  const names = useCtpNames();
  const ctp = vm.equippedCtpOf(agent.id, n);
  const { setNodeRef, isOver } = useDroppable({ id: `agent:${agent.id}:${n}` });
  return (
    <div
      ref={setNodeRef}
      // Com um CTP selecionado na paleta, tocar no slot equipa (sem abrir a gaveta).
      onClickCapture={(e) => {
        if (!vm.armedCtp) return;
        e.preventDefault();
        e.stopPropagation();
        vm.tapAgent(agent.id, n);
      }}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "flex items-center gap-1 rounded-md transition-[transform,box-shadow,background-color] duration-200",
        (vm.armedCtp || dragging) && "cursor-copy ring-1 ring-energy/60",
        isOver && "scale-[1.02] bg-energy/10 ring-2 ring-energy",
      )}
    >
      <span className="w-10 shrink-0 text-[0.62rem] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">
        {t("common:ctpSlot.label", { n })}
      </span>
      <CtpPicker ctps={vm.ctps} value={ctp?.id ?? null} onChange={(id) => vm.equip(agent.id, id, n)} targetName={agent.name}>
        <button
          type="button"
          className={cn(
            "flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors",
            ctp ? "border border-border bg-secondary hover:bg-accent" : "border border-dashed border-border text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
        >
          {ctp ? (
            <>
              <CtpBadge key={ctp.id} ctp={ctp} size="xs" />
              <span className="min-w-0 flex-1 truncate font-medium">{names.ctpName(ctp)}</span>
              <span className="shrink-0 text-muted-foreground">{t("common:ctpPicker.change")}</span>
            </>
          ) : (
            <>
              <PlusIcon className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{n === 2 ? t("roster:ctp2Optional") : t("common:ctpPicker.choose")}</span>
            </>
          )}
        </button>
      </CtpPicker>
      {ctp && (
        <Button size="icon-sm" variant="ghost" aria-label={t("common:ctpPicker.remove")} onClick={() => vm.equip(agent.id, null, n)}>
          <XIcon />
        </Button>
      )}
    </div>
  );
}

/**
 * Cartão do agente, no estilo da tela Hoje: retrato em destaque (colorido = você tem, preto e branco
 * = não tem), os uniformes como miniaturas para marcar e os CTPs 1 e 2 (alvos de arrastar e soltar).
 */
function AgentRosterCard({ agent, vm, dragging }: { agent: Agent; vm: RosterVm; dragging: boolean }) {
  const { t } = useTranslation(["roster", "common", "days"]);
  const activeUniforms = vm.visibleUniforms(agent);
  const ownedCount = activeUniforms.filter((u) => vm.isOwned(u.id)).length;
  const isOwned = ownedCount > 0;
  const ctp = vm.equippedCtpOf(agent.id);
  // Atributos são do traje: o cartão mostra os lados de todos os trajes e o resumo do principal.
  const main = activeUniforms.find((u) => u.slug === "padrao") ?? activeUniforms[0] ?? agent.uniforms[0];
  const cover = activeUniforms.find((u) => vm.isOwned(u.id) && u.portrait) ?? main;
  const sides = [...new Set(activeUniforms.map((u) => u.side))].filter((s) => s !== "UNKNOWN");
  return (
    <li className="min-w-0">
      <div
        className={cn("glass flex h-full flex-col gap-3 rounded-md border bg-card p-3 transition-colors", isOwned ? "border-border" : "border-border/60")}
        onClick={() => vm.tapAgent(agent.id)}
      >
        <div className="flex items-start gap-3">
          <span className="relative block size-16 shrink-0 overflow-hidden rounded-md bg-foreground/[0.03] ring-1 ring-border">
            {cover?.portrait ? (
              // eslint-disable-next-line @next/next/no-img-element -- retrato do catálogo
              <img src={cover.portrait} alt="" loading="lazy" decoding="async" className={cn("size-full object-cover", !isOwned && "opacity-45 grayscale")} />
            ) : (
              <span className="flex size-full items-center justify-center font-heading text-lg text-muted-foreground">{agent.name.slice(0, 2)}</span>
            )}
            {ctp && <CtpBadge ctp={ctp} size="xs" className="absolute right-0.5 bottom-0.5" />}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className={cn("truncate font-heading text-lg leading-tight", !isOwned && "text-muted-foreground")}>{agent.name}</span>
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
              {sides.map((side) => (
                <Badge key={side} variant={side === "HERO" ? "hero" : "villain"}>
                  <AttributeLabel value={side} />
                </Badge>
              ))}
              {main && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <AttributeLabel value={main.species} />
                  <span aria-hidden>·</span>
                  <AttributeLabel value={main.attackType} />
                </span>
              )}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {activeUniforms.map((u) => {
            const owned = vm.isOwned(u.id);
            return (
              <Hint key={u.id} label={`${u.name} · ${t(`common:values.${u.side}`)}`}>
                <Toggle
                  pressed={owned}
                  onPressedChange={() => vm.toggle(u.id)}
                  onClick={(e) => e.stopPropagation()}
                  variant="outline"
                  className={cn(
                    "h-auto min-h-10 max-w-full gap-2 rounded-md py-1 pr-2.5 pl-1 data-[state=on]:bg-transparent",
                    owned ? "border-foreground/25 bg-foreground/[0.06] data-[state=on]:bg-foreground/[0.06]" : "border-border text-muted-foreground",
                  )}
                  aria-label={`${agent.name} — ${u.name}`}
                >
                  <Avatar className="size-8 shrink-0 rounded-sm after:hidden">
                    <AvatarImage src={u.portrait || undefined} alt="" loading="lazy" decoding="async" className={cn("rounded-sm", !owned && "opacity-50 grayscale")} />
                    <AvatarFallback className="rounded-sm text-xs">{agent.name.slice(0, 2)}</AvatarFallback>
                  </Avatar>
                  <span className={cn("min-w-0 truncate text-xs", owned && "font-semibold text-foreground")}>{u.name}</span>
                </Toggle>
              </Hint>
            );
          })}
        </div>
        <div className="-mt-1 flex items-center justify-between gap-2">
          <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">{t("roster:uniformsOwned", { owned: ownedCount, total: activeUniforms.length })}</span>
          <Button
            size="xs"
            variant="ghost"
            className="-mr-1.5"
            onClick={(e) => {
              e.stopPropagation();
              vm.setAgentOwned(agent.id, ownedCount < activeUniforms.length);
            }}
          >
            {ownedCount < activeUniforms.length ? t("roster:markAgent") : t("roster:unmarkAgent")}
          </Button>
        </div>
        {isOwned && (
          <div className="mt-auto flex flex-col gap-1.5 border-t border-border pt-2.5">
            {CTP_SLOTS.map((n) => (
              <RosterCtpSlot key={n} agent={agent} vm={vm} n={n} dragging={dragging} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

export function RosterView() {
  const { t } = useTranslation(["roster", "common"]);
  const vm = useRosterViewModel({
    imported: t("roster:backup.imported"),
    invalid: t("roster:backup.invalid"),
  });
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [draggingCtp, setDraggingCtp] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const names = useCtpNames();
  const activeFilters = Object.values(vm.filters).filter(Boolean).length + [vm.ctpFilter.type, vm.ctpFilter.quality].filter(Boolean).length;
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDraggingCtp(null);
    if (!over) return;
    const [, agentId, n] = String(over.id).split(":");
    vm.equip(agentId, String(active.data.current?.ctpId ?? ""), Number(n) === 2 ? 2 : 1);
  };
  const palette = (idPrefix: string) => (
    <CtpPalette ctps={vm.ctps} armedCtp={vm.armedCtp} onArm={vm.armCtp} idPrefix={idPrefix} />
  );

  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active }) => setDraggingCtp(String(active.data.current?.ctpId ?? ""))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDraggingCtp(null)}
      accessibility={{ screenReaderInstructions: { draggable: t("days:myTeam.dnd.instructions") } }}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 font-heading text-3xl font-bold">
              <UsersIcon className="size-7 text-energy" />
              {t("roster:title")}
            </h1>
            <p className="text-sm text-muted-foreground">{t("roster:subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="h-7 px-3 text-sm tabular-nums">
              {t("roster:owned", { owned: vm.ownedAgentCount, total: vm.totalAgents })}
            </Badge>
            <HelpHint title={t("roster:help.title")} guide="roster">
              <p>{t("roster:help.text1")}</p>
              <p>{t("roster:help.text2")}</p>
            </HelpHint>
          </div>
        </div>

        <Card size="sm">
          <CardContent className="flex flex-col gap-3">
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                placeholder={t("roster:search")}
                value={vm.search}
                onChange={(e) => vm.setSearch(e.target.value)}
                aria-label={t("roster:search")}
              />
            </InputGroup>
            <Button
              variant="outline"
              size="sm"
              className="self-start sm:hidden"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((o) => !o)}
            >
              <SlidersHorizontalIcon data-icon="inline-start" />
              {t("roster:filters")}
              {activeFilters > 0 && <Badge variant="energy">{activeFilters}</Badge>}
            </Button>
            <div className={cn("flex-col gap-2 sm:flex", filtersOpen ? "flex" : "hidden")}>
              {CRITERION_ATTRIBUTES.map((attr) => (
                <div key={attr} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <span className="text-xs text-muted-foreground sm:w-28 sm:shrink-0">{t(`common:attributes.${attr}`)}</span>
                  <ToggleGroup
                    type="single"
                    size="sm"
                    variant="outline"
                    value={vm.filters[attr] ?? ""}
                    onValueChange={(v) => vm.setFilter(attr, v)}
                    className="flex-wrap"
                  >
                    {CRITERION_VALUES[attr].map((v) => (
                      <ToggleGroupItem key={v} value={v} className="gap-1">
                        <AttributeLabel value={v} />
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              ))}
              {/* CTP equipado (slot 1 ou 2): tipo, qualidade ou os dois. */}
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                <span className="text-xs text-muted-foreground sm:w-28 sm:shrink-0">{t("roster:ctpFilter.type")}</span>
                <ToggleGroup
                  type="single"
                  size="sm"
                  variant="outline"
                  value={vm.ctpFilter.type ?? ""}
                  onValueChange={(v) => vm.setCtpFilter({ type: v || undefined })}
                  className="flex-wrap"
                >
                  {vm.ctpTypes.map((type) => (
                    <ToggleGroupItem key={type.code} value={type.code} className="gap-1.5">
                      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: type.colors.MIGHTY }} />
                      {names.typeName(type)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                <span className="text-xs text-muted-foreground sm:w-28 sm:shrink-0">{t("roster:ctpFilter.quality")}</span>
                <ToggleGroup
                  type="single"
                  size="sm"
                  variant="outline"
                  value={vm.ctpFilter.quality ?? ""}
                  onValueChange={(v) => vm.setCtpFilter({ quality: v || undefined })}
                  className="flex-wrap"
                >
                  {CTP_QUALITIES.map((q) => (
                    <ToggleGroupItem key={q} value={q}>
                      {t(`common:quality.${q}`)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            </div>
            {vm.hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => {
                  vm.clearFilters();
                  vm.setSearch("");
                }}
              >
                <XIcon data-icon="inline-start" />
                {t("roster:clearFilters")}
              </Button>
            )}
          </CardContent>
        </Card>

        {vm.armedCtp && (
          <Alert className="sticky top-16 z-30 border-energy/40 bg-background/95">
            <ZapIcon className="text-energy" />
            <AlertDescription>{t("roster:ctpArmed")}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <QueryState
            isLoading={vm.isLoading}
            isError={vm.isError}
            retry={vm.retry}
            skeleton={
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            }
          >
            {vm.agents.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("roster:empty")}</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {vm.agents.map((agent) => (
                  <AgentRosterCard key={agent.id} agent={agent} vm={vm} dragging={!!draggingCtp} />
                ))}
              </ul>
            )}
          </QueryState>
          <aside className="hidden lg:block">
            <Card size="sm" className="sticky top-20">
              <CardHeader>
                <CardTitle>{t("roster:ctpTitle")}</CardTitle>
                <CardDescription>{t("days:myTeam.palette.hint")}</CardDescription>
              </CardHeader>
              <CardContent>{palette("ctp-aside")}</CardContent>
            </Card>
          </aside>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("roster:backup.title")}</CardTitle>
              <CardDescription>{t("roster:localNote")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={vm.exportBackup}>
                <DownloadIcon data-icon="inline-start" />
                {t("roster:backup.export")}
              </Button>
              <Input
                id="backup-file"
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) vm.importBackup(file);
                  e.target.value = "";
                }}
              />
              <Button variant="outline" asChild>
                <label htmlFor="backup-file">
                  <UploadIcon data-icon="inline-start" />
                  {t("roster:backup.import")}
                </label>
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("common:resetTeams.title")}</CardTitle>
              <CardDescription>{t("common:resetTeams.text")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ResetTeamsOptions />
            </CardContent>
          </Card>
        </div>
        <CtpDragOverlay ctp={vm.ctps.find((c) => c.id === draggingCtp) ?? null} />
      </div>
    </DndContext>
  );
}
