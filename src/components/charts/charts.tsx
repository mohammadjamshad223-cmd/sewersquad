"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/**
 * Chart tokens live in globals.css (--chart-*) with separate light and dark steps, validated with
 * the dataviz palette checker against each surface. Read at render time so charts follow the theme.
 */
const FALLBACK = { series1: "#58981f", revenue: "#257de0", profit: "#008a17", grid: "#e8eaee", ink: "#52514e", surface: "#ffffff" };
type Tokens = typeof FALLBACK;

function readTokens(): Tokens {
  if (typeof window === "undefined") return FALLBACK;
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string, fb: string) => cs.getPropertyValue(name).trim() || fb;
  return { series1: v("--chart-1", FALLBACK.series1), revenue: v("--chart-revenue", FALLBACK.revenue), profit: v("--chart-profit", FALLBACK.profit), grid: v("--chart-grid", FALLBACK.grid), ink: v("--chart-ink", FALLBACK.ink), surface: v("--chart-surface", FALLBACK.surface) };
}

/** Current chart colors; updates when the theme switches (class on <html> or the device setting). */
function useChartTokens(): Tokens {
  const [t, setT] = React.useState<Tokens>(FALLBACK);
  React.useEffect(() => {
    const update = () => setT(readTokens());
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", update);
    return () => { mo.disconnect(); mq.removeEventListener("change", update); };
  }, []);
  return t;
}

type Fmt = "cents" | "gallons" | "number";
function fmt(v: number, f: Fmt, compact = false) {
  if (f === "cents") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: compact ? "compact" : "standard", maximumFractionDigits: compact ? 1 : 2 }).format(v / 100);
  const n = new Intl.NumberFormat("en-US", { notation: compact ? "compact" : "standard", maximumFractionDigits: compact ? 1 : 0 }).format(v);
  return f === "gallons" ? `${n} gal` : n;
}

function TooltipBox({ active, payload, label, format, seriesName, color }: { active?: boolean; payload?: { value: number }[]; label?: string; format: Fmt; seriesName: string; color: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-surface px-3 py-2 text-[12px] shadow-pop">
      <p className="font-medium text-foreground">{label}</p>
      <p className="mt-0.5 flex items-center gap-2 text-muted-foreground">
        <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden />
        {seriesName}: <span className="font-medium tabular-nums text-foreground">{fmt(payload[0]!.value, format)}</span>
      </p>
    </div>
  );
}

function DataTable({ data, xKey, yKey, format, seriesName }: { data: Record<string, unknown>[]; xKey: string; yKey: string; format: Fmt; seriesName: string }) {
  return (
    <details className="mt-2 text-[12px]">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">View as table</summary>
      <table className="mt-2 w-full">
        <thead>
          <tr className="text-left text-muted-foreground">
            <th className="py-1 font-medium">Period</th>
            <th className="py-1 text-right font-medium">{seriesName}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.map((d, i) => (
            <tr key={i}>
              <td className="py-1">{String(d[xKey])}</td>
              <td className="py-1 text-right tabular-nums">{fmt(Number(d[yKey]), format)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

const axisProps = (t: Tokens) => ({ tick: { fill: t.ink, fontSize: 11 }, tickLine: false, axisLine: false }) as const;

export function BarSeries({ data, xKey, yKey, format = "number", seriesName, height = 220 }: { data: Record<string, unknown>[]; xKey: string; yKey: string; format?: Fmt; seriesName: string; height?: number }) {
  const t = useChartTokens();
  if (data.length === 0 || data.every((d) => !Number(d[yKey]))) return <p className="py-10 text-center text-[13px] text-muted-foreground">No data for this period.</p>;
  return (
    <div>
      <div style={{ height }} role="img" aria-label={`${seriesName} bar chart`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke={t.grid} />
            <XAxis dataKey={xKey} {...axisProps(t)} interval="preserveStartEnd" minTickGap={12} />
            <YAxis {...axisProps(t)} width={56} tickFormatter={(v: number) => fmt(v, format, true)} />
            <Tooltip cursor={{ fill: "rgba(42,120,214,0.08)" }} content={<TooltipBox format={format} seriesName={seriesName} color={t.series1} />} />
            <Bar dataKey={yKey} fill={t.series1} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} xKey={xKey} yKey={yKey} format={format} seriesName={seriesName} />
    </div>
  );
}

export function LineSeries({ data, xKey, yKey, format = "number", seriesName, height = 220 }: { data: Record<string, unknown>[]; xKey: string; yKey: string; format?: Fmt; seriesName: string; height?: number }) {
  const t = useChartTokens();
  if (data.length === 0) return <p className="py-10 text-center text-[13px] text-muted-foreground">No data for this period.</p>;
  return (
    <div>
      <div style={{ height }} role="img" aria-label={`${seriesName} line chart`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={t.grid} />
            <XAxis dataKey={xKey} {...axisProps(t)} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...axisProps(t)} width={56} tickFormatter={(v: number) => fmt(v, format, true)} />
            <Tooltip cursor={{ stroke: t.ink, strokeDasharray: "3 3" }} content={<TooltipBox format={format} seriesName={seriesName} color={t.series1} />} />
            <Line dataKey={yKey} stroke={t.series1} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: t.surface, strokeWidth: 2 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} xKey={xKey} yKey={yKey} format={format} seriesName={seriesName} />
    </div>
  );
}

/** Ranked horizontal bars as plain HTML: direct-labeled, readable at any width. */
export function RankedBars({ rows, format = "cents" }: { rows: { name: string; value: number }[]; format?: Fmt }) {
  const t = useChartTokens();
  if (rows.length === 0) return <p className="py-6 text-center text-[13px] text-muted-foreground">No data for this period.</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="text-[13px]" title={`${r.name}: ${fmt(r.value, format)}`}>
          <div className="flex justify-between gap-3">
            <span className="truncate">{r.name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{fmt(r.value, format)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-subtle">
            <div className="h-2 rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: t.series1 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

type MonthMoney = { label: string; revenueCents: number; profitCents: number };

function MoneyTooltip({ active, payload, label, t }: { active?: boolean; payload?: { dataKey: string; value: number }[]; label?: string; t: Tokens }) {
  if (!active || !payload?.length) return null;
  const rows = [{ key: "revenueCents", name: "Revenue", color: t.revenue }, { key: "profitCents", name: "Profit", color: t.profit }];
  return (
    <div className="rounded-md border bg-surface px-3 py-2 text-[12px] shadow-pop">
      <p className="font-medium text-foreground">{label}</p>
      {rows.map((r) => {
        const v = payload.find((p) => p.dataKey === r.key)?.value ?? 0;
        return (
          <p key={r.key} className="mt-0.5 flex items-center gap-2 text-muted-foreground">
            <span className="h-2 w-2 rounded-sm" style={{ background: r.color }} aria-hidden />
            {r.name}: <span className="font-medium tabular-nums text-foreground">{fmt(v, "cents")}</span>
          </p>
        );
      })}
    </div>
  );
}

/** Revenue (blue) and profit (green) side by side per month, one dollar axis. */
export function RevenueProfitChart({ data, height = 260 }: { data: MonthMoney[]; height?: number }) {
  const t = useChartTokens();
  if (data.length === 0 || data.every((d) => !d.revenueCents && !d.profitCents)) return <p className="py-10 text-center text-[13px] text-muted-foreground">No data for this period.</p>;
  const hasLoss = data.some((d) => d.profitCents < 0);
  return (
    <div>
      <div style={{ height }} role="img" aria-label="Revenue and profit by month, bar chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%" barGap={2}>
            <CartesianGrid vertical={false} stroke={t.grid} />
            <XAxis dataKey="label" {...axisProps(t)} interval="preserveStartEnd" minTickGap={8} />
            <YAxis {...axisProps(t)} width={56} tickFormatter={(v: number) => fmt(v, "cents", true)} />
            {hasLoss && <ReferenceLine y={0} stroke={t.ink} strokeWidth={1} />}
            <Tooltip cursor={{ fill: t.grid, opacity: 0.5 }} content={<MoneyTooltip t={t} />} />
            <Legend verticalAlign="top" align="right" height={28} iconType="square" iconSize={10} itemSorter={(i) => (i.value === "Revenue" ? 0 : 1)} formatter={(value: string) => <span style={{ color: t.ink, fontSize: 12 }}>{value}</span>} />
            <Bar name="Revenue" dataKey="revenueCents" fill={t.revenue} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            <Bar name="Profit" dataKey="profitCents" fill={t.profit} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-[12px]">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">View as table</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Month</th><th className="py-1 text-right font-medium">Revenue</th><th className="py-1 text-right font-medium">Profit</th></tr>
          </thead>
          <tbody className="divide-y">
            {data.map((d) => (
              <tr key={d.label}><td className="py-1">{d.label}</td><td className="py-1 text-right tabular-nums">{fmt(d.revenueCents, "cents")}</td><td className="py-1 text-right tabular-nums">{fmt(d.profitCents, "cents")}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
