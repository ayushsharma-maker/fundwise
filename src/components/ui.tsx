import { fmtPct, fmtPp, SIGNAL_META, tone } from "@/lib/format";
import { Info } from "lucide-react";
import Link from "next/link";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Delta({ value, pp = false, className, size = "md" }: { value: number | null | undefined; pp?: boolean; className?: string; size?: "sm" | "md" | "lg" }) {
  const t = tone(value);
  const color = t === "up" ? "text-up" : t === "down" ? "text-down" : "text-muted";
  const arrow = t === "up" ? "▲" : t === "down" ? "▼" : "";
  const sz = size === "lg" ? "text-2xl" : size === "sm" ? "text-xs" : "text-sm";
  return (
    <span className={cx("num inline-flex items-center gap-1 font-semibold", color, sz, className)}>
      {arrow && <span className="text-[0.65em]">{arrow}</span>}
      {pp ? fmtPp(value) : fmtPct(value)}
    </span>
  );
}

/** Pill showing a delta on a dark background (Pilo-style). */
export function DeltaPill({ value }: { value: number | null | undefined }) {
  const t = tone(value);
  return (
    <span className={cx("num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold", t === "up" ? "bg-lime text-ink" : t === "down" ? "bg-down text-white" : "bg-white/15 text-white")}>
      {t === "up" ? "▲" : t === "down" ? "▼" : "•"} {fmtPct(value)}
    </span>
  );
}

export const GLOSSARY: Record<string, string> = {
  NAV: "Net Asset Value — the price of one unit of the fund, published once per business day.",
  Benchmark: "The index a fund is supposed to beat or track. Think of it as the fund's yardstick.",
  "Category average": "The average return of similar funds (same SEBI category, Direct-Growth plans). Tells you how peers did.",
  YTD: "Year to date — change since the last NAV of 31 December last year.",
  "1W": "Week on week — latest NAV vs the last NAV on or before 7 days earlier.",
  "1M": "Month on month — latest NAV vs the last NAV on or before the same date last month.",
  "pts": "Percentage points — the gap between two returns. +1.0 pts means the fund did 1% better.",
  "Scheme code": "AMFI's unique number for each fund plan, e.g. 120716. You'll find it on your statement or mfapi.in.",
  "Index fund": "A fund that simply copies an index, so it should move almost exactly with it.",
  Debt: "Funds that lend money (bonds). Returns are smaller and steadier, and move with interest rates.",
};

export function Tip({ term, children, className }: { term: keyof typeof GLOSSARY | string; children?: React.ReactNode; className?: string }) {
  const text = GLOSSARY[term] ?? term;
  return (
    <span className={cx("group relative inline-flex items-center gap-1", className)}>
      {children ?? term}
      <button type="button" aria-label={`What is ${term}?`} className="text-muted/70 outline-none hover:text-ink focus-visible:text-ink">
        <Info className="h-3.5 w-3.5" />
      </button>
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs font-medium normal-case leading-snug tracking-normal text-white opacity-0 shadow-xl transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        {text}
      </span>
    </span>
  );
}

export function Card({ children, className, dark = false, as: As = "section" }: { children: React.ReactNode; className?: string; dark?: boolean; as?: "section" | "div" | "article" }) {
  return (
    <As className={cx("rounded-[var(--radius-card)] p-5 sm:p-6", dark ? "bg-ink text-white" : "border border-line bg-card", className)}>
      {children}
    </As>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx("text-[11px] font-bold uppercase tracking-[0.14em] text-muted", className)}>{children}</p>;
}

export function SignalBadge({ signal }: { signal: string | null | undefined }) {
  const m = SIGNAL_META[signal ?? "insufficient_data"] ?? SIGNAL_META.insufficient_data;
  return <span title={m.plain} className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold", m.cls)}>{m.label}</span>;
}

export function SourceNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cx("text-[11px] leading-relaxed text-muted", className)}>{children}</p>;
}

export function PageHeader({ eyebrow, title, sub, action }: { eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
        <h1 className="display text-4xl font-bold sm:text-5xl">{title}</h1>
        {sub && <p className="mt-3 text-[15px] leading-relaxed text-muted">{sub}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </header>
  );
}

export function EmptyState({ title, body, href, cta }: { title: string; body: string; href?: string; cta?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-line bg-card/60 p-10 text-center">
      <p className="display text-2xl font-bold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p>
      {href && cta && (
        <Link href={href} className="mt-5 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-graphite">
          {cta}
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message }: { title?: string; message: string }) {
  return (
    <div role="alert" className="rounded-[var(--radius-card)] border border-down/30 bg-down/5 p-6">
      <p className="font-bold text-down">{title}</p>
      <p className="mt-1 text-sm text-ink/80">{message}</p>
    </div>
  );
}

export function Stat({ label, value, sub, tip }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tip?: string }) {
  return (
    <div>
      <Eyebrow>{tip ? <Tip term={tip}>{label}</Tip> : label}</Eyebrow>
      <div className="mt-1.5">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}
