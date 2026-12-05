"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cx } from "./ui";

type P = { date: string; value: number };
export type ChartSeries = { key: string; label: string; color: string; data: P[]; dashed?: boolean };

const RANGES = [
  { key: "1M", days: 31 },
  { key: "3M", days: 92 },
  { key: "6M", days: 183 },
  { key: "1Y", days: 366 },
] as const;

function shortDate(d: string) {
  const dt = new Date(d + "T00:00:00Z");
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

function addDaysISO(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Rebased (=100) comparison chart: fund vs benchmark vs category average. */
export function ComparisonChart({ series, defaultRange = "3M", height = 280 }: { series: ChartSeries[]; defaultRange?: (typeof RANGES)[number]["key"]; height?: number }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>(defaultRange);
  const available = series.filter((s) => s.data.length > 1);
  const data = useMemo(() => {
    if (!available.length) return [];
    const end = available.map((s) => s.data.at(-1)!.date).sort().at(-1)!;
    const start = addDaysISO(end, -RANGES.find((r) => r.key === range)!.days);
    const dates = [...new Set(available[0].data.filter((p) => p.date >= start).map((p) => p.date))].sort();
    if (!dates.length) return [];
    const rows: Record<string, number | string | null>[] = dates.map((d) => ({ date: d }));
    for (const s of available) {
      // base = last value on/before the first date
      let j = 0;
      const pts = s.data;
      let base: number | null = null;
      rows.forEach((row) => {
        const d = row.date as string;
        while (j + 1 < pts.length && pts[j + 1].date <= d) j++;
        const v = pts[j].date <= d ? pts[j].value : null;
        if (v != null && base == null) base = v;
        row[s.key] = v != null && base ? Math.round((v / base) * 10000) / 100 - 100 : null;
      });
    }
    return rows;
  }, [available, range]);

  if (!available.length) return <div className="grid h-[200px] place-items-center text-sm text-muted">No history yet — refresh data to load charts.</div>;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {available.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
              <span className="h-2 w-4 rounded-full" style={{ background: s.color, opacity: s.dashed ? 0.6 : 1 }} />
              {s.label}
            </span>
          ))}
        </div>
        <div className="flex rounded-full bg-paper p-1" role="tablist" aria-label="Chart range">
          {RANGES.map((r) => (
            <button key={r.key} role="tab" aria-selected={range === r.key} onClick={() => setRange(r.key)}
              className={cx("rounded-full px-3 py-1 text-xs font-bold transition", range === r.key ? "bg-ink text-white" : "text-muted hover:text-ink")}>
              {r.key}
            </button>
          ))}
        </div>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="#e4e2da" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "#6b6e68" }} axisLine={false} tickLine={false} minTickGap={36} />
            <YAxis tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`} tick={{ fontSize: 11, fill: "#6b6e68" }} axisLine={false} tickLine={false} width={56} domain={["auto", "auto"]} />
            <Tooltip
              contentStyle={{ background: "#0b0c0b", border: "none", borderRadius: 14, color: "#fff", fontSize: 12 }}
              labelStyle={{ color: "#c8f135", fontWeight: 700 }}
              labelFormatter={(d) => shortDate(String(d))}
              formatter={(v: number, name: string) => [`${v > 0 ? "+" : ""}${v.toFixed(2)}%`, available.find((s) => s.key === name)?.label ?? name]}
            />
            {available.map((s) => (
              <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={s.dashed ? 1.75 : 2.5} strokeDasharray={s.dashed ? "5 4" : undefined} dot={false} connectNulls isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Lime area chart on dark card — portfolio growth (base 100). */
export function PortfolioChart({ data }: { data: P[] }) {
  if (data.length < 2) return <div className="grid h-[180px] place-items-center text-sm text-white/50">Not enough history yet.</div>;
  const rows = data.map((p) => ({ date: p.date, value: Math.round((p.value - 100) * 100) / 100 }));
  return (
    <div className="h-[190px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 6, right: 4, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="lime" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c8f135" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#c8f135" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "rgba(255,255,255,0.45)" }} axisLine={false} tickLine={false} minTickGap={48} />
          <YAxis tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`} tick={{ fontSize: 11, fill: "rgba(255,255,255,0.45)" }} axisLine={false} tickLine={false} width={52} domain={["auto", "auto"]} />
          <Tooltip
            contentStyle={{ background: "#c8f135", border: "none", borderRadius: 12, color: "#0b0c0b", fontSize: 12, fontWeight: 700 }}
            labelFormatter={(d) => shortDate(String(d))}
            formatter={(v: number) => [`${v > 0 ? "+" : ""}${v.toFixed(2)}%`, "Portfolio"]}
          />
          <Area type="monotone" dataKey="value" stroke="#c8f135" strokeWidth={2.5} fill="url(#lime)" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({ data, up }: { data: P[]; up: boolean }) {
  if (data.length < 2) return <div className="h-10 w-24" />;
  return (
    <div className="h-10 w-24" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
          <defs>
            <linearGradient id={up ? "spUp" : "spDown"} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={up ? "#12805c" : "#d1453b"} stopOpacity={0.25} />
              <stop offset="100%" stopColor={up ? "#12805c" : "#d1453b"} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Area type="monotone" dataKey="value" stroke={up ? "#12805c" : "#d1453b"} strokeWidth={1.75} fill={`url(#${up ? "spUp" : "spDown"})`} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Weekly bars for multi-week report history. */
export function WeeklyTrend({ rows, series }: { rows: Record<string, string | number | null>[]; series: { key: string; label: string; color: string }[] }) {
  if (rows.length < 1) return null;
  return (
    <div className="h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#e4e2da" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="week" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "#6b6e68" }} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: "#6b6e68" }} axisLine={false} tickLine={false} width={48} />
          <Tooltip
            contentStyle={{ background: "#0b0c0b", border: "none", borderRadius: 14, color: "#fff", fontSize: 12 }}
            labelFormatter={(d) => `Week ending ${shortDate(String(d))}`}
            formatter={(v: number, name: string) => [`${v > 0 ? "+" : ""}${Number(v).toFixed(2)}%`, series.find((s) => s.key === name)?.label ?? name]}
          />
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2.25} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export const FUND_COLORS = ["#0b0c0b", "#175a43", "#a6d10f", "#c98a12", "#6d5bd0", "#d1453b", "#2f80c9", "#8a8f86"];
