// Peças da tela de pontuações usadas no modo por dia e no modo por semana.
import { useState } from "react";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next/pages";
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SeasonId } from "@/models/domain/enums";
import { parsePoints, type Comparison } from "@/models/rules/scores";

export const COMPACT_TABLE = "text-xs sm:text-sm [&_td]:px-1.5 [&_th]:px-1.5 sm:[&_td]:px-2 sm:[&_th]:px-2";

export function useFormat() {
  const { locale } = useRouter();
  const number = new Intl.NumberFormat(locale);
  const compact = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    timeZone: "UTC",
  });
  return {
    n: (v: number) => number.format(v),
    compact: (v: number) => compact.format(v),
    signed: (v: number) => `${v > 0 ? "+" : ""}${number.format(v)}`,
    pct: (v: number) => `${v > 0 ? "+" : ""}${percent.format(v)}`,
    date: (d: string) => date.format(new Date(`${d}T00:00:00Z`)),
  };
}

/** "Temporada · Paralisia e Choque" (só o rótulo, sem a temporada do jogo conhecida). */
export function useSeasonName() {
  const { t } = useTranslation("common");
  return (id: SeasonId | null, label: string) => (id ? `${label} · ${t(`seasons.${id}`)}` : label);
}

/** Crescimento contra o mês anterior: verde se cresceu, vermelho se caiu, com a porcentagem. */
export function GrowthBadge({ cmp, className }: { cmp: Comparison; className?: string }) {
  const f = useFormat();
  if (cmp.delta === null) return null;
  const up = cmp.delta >= 0;
  return (
    <Badge variant="outline" className={cn("tabular-nums", up ? "text-gain" : "text-loss", className)}>
      {up ? <TrendingUpIcon /> : <TrendingDownIcon />}
      {cmp.pct === null ? f.signed(cmp.delta) : f.pct(cmp.pct)}
    </Badge>
  );
}

/** Cartão de número com crescimento, no estilo dos "section cards" do dashboard do shadcn. */
export function StatCard({ label, cmp, footer, note }: { label: string; cmp: Comparison; footer?: string; note?: string }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  return (
    <Card className="bg-linear-to-t from-energy/5 to-card">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="font-heading text-2xl font-bold tabular-nums sm:text-3xl">
          {cmp.current === null ? "—" : f.n(cmp.current)}
        </CardTitle>
        <CardAction>
          <GrowthBadge cmp={cmp} />
        </CardAction>
      </CardHeader>
      <CardFooter className="flex-col items-start gap-0.5 text-xs text-muted-foreground">
        {cmp.previous === null ? (
          <span>{t("compare.noPrevious")}</span>
        ) : (
          <span>
            {t("compare.previousWas", { value: f.n(cmp.previous) })}
            {cmp.delta !== null && <span className={cmp.delta >= 0 ? "text-gain" : "text-loss"}> ({f.signed(cmp.delta)})</span>}
          </span>
        )}
        {footer && <span>{footer}</span>}
        {note && <span className="font-medium text-foreground">{note}</span>}
      </CardFooter>
    </Card>
  );
}

/** Campo de pontuação: aceita "1.234.567"; salva ao sair do campo ou com Enter, e vazio apaga. */
export function ScoreInput({ value, onSave, label }: { value: number | null; onSave: (v: number | null) => void; label: string }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const commit = () => {
    if (draft === null) return;
    const v = draft.trim() === "" ? null : parsePoints(draft);
    if (draft.trim() !== "" && v === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft(null);
    if (v !== value) onSave(v);
  };
  return (
    <div className="flex flex-col gap-1">
      <Input
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        placeholder={t("entry.placeholder")}
        className="h-11 font-heading text-lg tabular-nums"
        value={draft ?? (value === null ? "" : f.n(value))}
        onFocus={() => setDraft(value === null ? "" : String(value))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
      />
      {invalid && <span className="text-xs text-destructive">{t("entry.invalid")}</span>}
    </div>
  );
}

export type CompareRow = Comparison & { label: string; detail?: string };

/** Dica do gráfico: esta temporada, o mês anterior, a diferença e a porcentagem. */
export function CompareTooltip({ active, payload }: { active?: boolean; payload?: { payload: CompareRow }[] }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="grid min-w-44 gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <span className="font-medium">
        {row.label}
        {row.detail && <span className="ml-1 font-normal text-muted-foreground">{row.detail}</span>}
      </span>
      <span className="flex justify-between gap-3">
        <span className="text-muted-foreground">{t("compare.current")}</span>
        <span className="font-mono font-medium tabular-nums">{row.current === null ? "—" : f.n(row.current)}</span>
      </span>
      <span className="flex justify-between gap-3">
        <span className="text-muted-foreground">{t("compare.previous")}</span>
        <span className="font-mono font-medium tabular-nums">{row.previous === null ? "—" : f.n(row.previous)}</span>
      </span>
      {row.delta !== null && (
        <span className={cn("flex justify-between gap-3 font-medium", row.delta >= 0 ? "text-gain" : "text-loss")}>
          <span>{t("compare.growth")}</span>
          <span className="font-mono tabular-nums">
            {f.signed(row.delta)}
            {row.pct !== null && ` (${f.pct(row.pct)})`}
          </span>
        </span>
      )}
    </div>
  );
}

/** Traço dos gráficos de pontuação: verde-escuro (esta temporada / ganho), vermelho-escuro (mês anterior / perda). */
export const LINE_GAIN = "#166534";
export const LINE_LOSS = "#991b1b";

/**
 * Esta temporada (área forte) contra o mês anterior (área clara e tracejada), no estilo do "Area
 * Chart - Interactive" do shadcn.
 */
export function CompareArea({ id, data }: { id: string; data: CompareRow[] }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const config = {
    previous: { label: t("compare.previous"), color: LINE_LOSS },
    current: { label: t("compare.current"), color: LINE_GAIN },
  } satisfies ChartConfig;
  const single = data.filter((d) => d.current !== null).length <= 1;
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <AreaChart data={data} margin={{ top: 8, left: 4, right: 8 }}>
        <defs>
          {(["previous", "current"] as const).map((k) => (
            <linearGradient key={k} id={`${id}-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={`var(--color-${k})`} stopOpacity={k === "current" ? 0.55 : 0.25} />
              <stop offset="95%" stopColor={`var(--color-${k})`} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} tick={{ fontSize: 11 }} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => f.compact(v)} tick={{ fontSize: 11 }} />
        <ChartTooltip cursor={{ strokeOpacity: 0.4 }} content={<CompareTooltip />} />
        <Area
          dataKey="previous"
          type="monotone"
          fill={`url(#${id}-previous)`}
          stroke="var(--color-previous)"
          strokeWidth={2}
          strokeDasharray="5 4"
          connectNulls
          isAnimationActive={false}
        />
        <Area
          dataKey="current"
          type="monotone"
          fill={`url(#${id}-current)`}
          stroke="var(--color-current)"
          strokeWidth={2}
          dot={single ? { r: 4, fill: "var(--color-current)", strokeWidth: 0 } : false}
          isAnimationActive={false}
        />
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  );
}

/** Crescimento contra o mês anterior: verde acima do zero, vermelho abaixo. */
export function GrowthArea({ id, data }: { id: string; data: CompareRow[] }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const values = data.flatMap((d) => (d.delta === null ? [] : [d.delta]));
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  // Ponto do degradê em que a área cruza o zero (a área vai do maior ao menor valor).
  const zero = max === min ? 1 : max / (max - min);
  const config = { delta: { label: t("compare.growth"), color: "var(--gain)" } } satisfies ChartConfig;
  const single = values.length <= 1;
  return (
    <ChartContainer config={config} className="aspect-auto h-40 w-full">
      <AreaChart data={data} margin={{ top: 8, left: 4, right: 8 }}>
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset={0} stopColor="var(--gain)" stopOpacity={0.4} />
            <stop offset={zero} stopColor="var(--gain)" stopOpacity={0.04} />
            <stop offset={zero} stopColor="var(--loss)" stopOpacity={0.04} />
            <stop offset={1} stopColor="var(--loss)" stopOpacity={0.4} />
          </linearGradient>
          <linearGradient id={`${id}-line`} x1="0" y1="0" x2="0" y2="1">
            <stop offset={zero} stopColor={LINE_GAIN} />
            <stop offset={zero} stopColor={LINE_LOSS} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} tick={{ fontSize: 11 }} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => f.compact(v)} tick={{ fontSize: 11 }} />
        <ReferenceLine y={0} stroke="var(--border)" />
        <ChartTooltip cursor={{ strokeOpacity: 0.4 }} content={<CompareTooltip />} />
        <Area
          dataKey="delta"
          type="monotone"
          baseValue={0}
          connectNulls
          fill={`url(#${id}-fill)`}
          // Degradê no traço só com ganho e perda juntos: numa linha reta (um sinal só) ele fica sem cor.
          stroke={max > 0 && min < 0 ? `url(#${id}-line)` : min < 0 ? LINE_LOSS : LINE_GAIN}
          strokeWidth={2}
          dot={
            single
              ? (p: { cx?: number; cy?: number; payload?: CompareRow; index?: number }) =>
                  p.payload?.delta === null || p.payload?.delta === undefined ? (
                    <g key={p.index} />
                  ) : (
                    <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={p.payload.delta >= 0 ? LINE_GAIN : LINE_LOSS} />
                  )
              : false
          }
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

/** Tabela do comparativo: cada dia (ou semana) com o mês anterior, a diferença e a porcentagem. */
export function CompareTable({ rows, unit }: { rows: CompareRow[]; unit: string }) {
  const { t } = useTranslation("scores");
  const f = useFormat();
  const shown = rows.filter((r) => r.current !== null || r.previous !== null);
  if (!shown.length) return null;
  return (
    <div className="max-h-80 overflow-auto rounded-md ring-1 ring-foreground/10">
      {/* No celular: células compactas, para a coluna de crescimento caber sem cortar. */}
      <Table className={COMPACT_TABLE}>
        <TableHeader>
          <TableRow>
            <TableHead>{unit}</TableHead>
            <TableHead className="text-right">{t("compare.current")}</TableHead>
            <TableHead className="hidden text-right sm:table-cell">{t("compare.previous")}</TableHead>
            <TableHead className="text-right">{t("compare.growth")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((r) => (
            <TableRow key={r.label}>
              <TableCell className="whitespace-nowrap">
                <span className="font-medium">{r.label}</span>
                {r.detail && <span className="ml-1.5 hidden text-xs text-muted-foreground sm:inline">{r.detail}</span>}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{r.current === null ? "—" : f.n(r.current)}</TableCell>
              <TableCell className="hidden text-right tabular-nums text-muted-foreground sm:table-cell">
                {r.previous === null ? "—" : f.n(r.previous)}
              </TableCell>
              <TableCell className="text-right">
                {r.delta === null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <span className="inline-flex flex-col items-end gap-0.5">
                    <GrowthBadge cmp={r} />
                    <span className={cn("hidden text-xs tabular-nums sm:inline", r.delta >= 0 ? "text-gain" : "text-loss")}>
                      {f.signed(r.delta)}
                    </span>
                  </span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
