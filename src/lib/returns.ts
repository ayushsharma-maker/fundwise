// Deterministic financial calculations. Gemini never computes numbers —
// it only receives the outputs of these functions.
import { addDays, daysBetween, previousYearEnd, subtractMonths } from "./dates";

export type Point = { date: string; value: number };
export type Period = "1W" | "1M" | "YTD";
export const PERIODS: Period[] = ["1W", "1M", "YTD"];

export type ReturnResult = {
  value: number; // decimal, 0.0123 = +1.23 %
  startDate: string; // actual observation used as base
  endDate: string; // actual observation used as end
  targetStart: string; // window start we asked for
};

/**
 * Window definitions (anchored on the as-of date = latest available NAV date):
 *  1W  : value on/before (asOf − 7 calendar days)
 *  1M  : value on/before (asOf − 1 calendar month, clamped to month end)
 *  YTD : value on/before 31 Dec of the previous year
 * Holidays/weekends: we take the last published value ON OR BEFORE the target.
 * If that value is older than MAX_BASE_GAP days the window is "insufficient data".
 */
export const MAX_BASE_GAP: Record<Period, number> = { "1W": 5, "1M": 7, YTD: 10 };
/** The end value must be no older than this many days vs the anchor date. */
export const MAX_END_GAP = 5;

export function windowStart(period: Period, asOf: string): string {
  switch (period) {
    case "1W":
      return addDays(asOf, -7);
    case "1M":
      return subtractMonths(asOf, 1);
    case "YTD":
      return previousYearEnd(asOf);
  }
}

/** Binary search: last point with date <= target. Series must be sorted ascending. */
export function valueOnOrBefore(series: Point[], target: string): Point | null {
  let lo = 0;
  let hi = series.length - 1;
  let ans: Point | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid].date <= target) {
      ans = series[mid];
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

export function computeReturn(series: Point[], period: Period, asOf: string): ReturnResult | null {
  if (!series.length) return null;
  const end = valueOnOrBefore(series, asOf);
  if (!end || daysBetween(end.date, asOf) > MAX_END_GAP) return null;
  const targetStart = windowStart(period, asOf);
  const base = valueOnOrBefore(series, targetStart);
  if (!base || base.value <= 0) return null;
  if (daysBetween(base.date, targetStart) > MAX_BASE_GAP[period]) return null;
  if (base.date >= end.date) return null;
  return { value: end.value / base.value - 1, startDate: base.date, endDate: end.date, targetStart };
}

export function computeAllReturns(series: Point[], asOf: string): Record<Period, ReturnResult | null> {
  return {
    "1W": computeReturn(series, "1W", asOf),
    "1M": computeReturn(series, "1M", asOf),
    YTD: computeReturn(series, "YTD", asOf),
  };
}

/** Relative performance in percentage points (decimal). Null-safe. */
export function excess(fund: number | null | undefined, other: number | null | undefined): number | null {
  if (fund == null || other == null) return null;
  return fund - other;
}

/** Simple arithmetic mean of available values; null when no values. */
export function mean(values: (number | null | undefined)[]): { value: number | null; count: number } {
  const v = values.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  if (!v.length) return { value: null, count: 0 };
  return { value: v.reduce((a, b) => a + b, 0) / v.length, count: v.length };
}

/** Multiply two series on matching dates (on-or-before for the second), e.g. index × FX. */
export function combineSeries(a: Point[], b: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of a) {
    const q = valueOnOrBefore(b, p.date);
    if (q && daysBetween(q.date, p.date) <= 5) out.push({ date: p.date, value: p.value * q.value });
  }
  return out;
}

/**
 * Portfolio return over a window, value-weighted by the units Meera holds today
 * (assumes units unchanged inside the window — SIP instalments are ignored).
 */
export function portfolioReturn(
  holdings: { units: number; series: Point[] }[],
  period: Period,
  asOf: string,
): number | null {
  let endValue = 0;
  let baseValue = 0;
  for (const h of holdings) {
    if (!h.units) continue;
    const r = computeReturn(h.series, period, asOf);
    if (!r) continue;
    const end = valueOnOrBefore(h.series, r.endDate)!;
    const base = valueOnOrBefore(h.series, r.startDate)!;
    endValue += h.units * end.value;
    baseValue += h.units * base.value;
  }
  return baseValue > 0 ? endValue / baseValue - 1 : null;
}

/** Rebase a series to 100 at the first point on/after `from` (for comparison charts). */
export function rebase(series: Point[], from: string): Point[] {
  const slice = series.filter((p) => p.date >= from);
  if (!slice.length) return [];
  const base = slice[0].value;
  return slice.map((p) => ({ date: p.date, value: (p.value / base) * 100 }));
}

export type Signal = "on_track" | "watch" | "lagging" | "insufficient_data";

/**
 * Per-fund signal (deterministic). Compares the fund to its yardstick
 * (benchmark if available, else category average) on 1M and YTD.
 *  lagging : behind by > 2 pp on 1M AND behind on YTD
 *  watch   : behind by > 1 pp on 1M OR behind by > 3 pp on YTD
 *  on_track: otherwise
 * Debt funds use tighter thresholds (0.25 pp / 0.5 pp) because returns are small.
 */
export function fundSignal(
  ex1M: number | null,
  exYTD: number | null,
  isDebt = false,
): Signal {
  if (ex1M == null && exYTD == null) return "insufficient_data";
  const t = isDebt ? { lag1m: 0.0025, watch1m: 0.001, watchYtd: 0.005 } : { lag1m: 0.02, watch1m: 0.01, watchYtd: 0.03 };
  if (ex1M != null && ex1M < -t.lag1m && (exYTD == null || exYTD < 0)) return "lagging";
  if ((ex1M != null && ex1M < -t.watch1m) || (exYTD != null && exYTD < -t.watchYtd)) return "watch";
  return "on_track";
}

export type Verdict = "No action needed" | "One fund worth watching" | "Consider reviewing your allocation";
export const VERDICTS: Verdict[] = ["No action needed", "One fund worth watching", "Consider reviewing your allocation"];

/**
 * Deterministic overall verdict from fund signals:
 *  0 funds flagged (watch/lagging) -> No action needed
 *  1 fund flagged                  -> One fund worth watching
 *  2+ funds flagged                -> Consider reviewing your allocation
 */
export function ruleVerdict(signals: Signal[]): Verdict {
  const flagged = signals.filter((s) => s === "lagging" || s === "watch").length;
  if (flagged >= 2) return "Consider reviewing your allocation";
  if (flagged === 1) return "One fund worth watching";
  return "No action needed";
}
