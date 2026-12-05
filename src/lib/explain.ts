// Deterministic plain-language sentences (no AI) used across the UI.
import { fmtPct } from "./format";

export function explainGap(...args: Parameters<typeof explainGapRaw>): string {
  return explainGapRaw(...args).replace(/\s+/g, " ").replace(/ ,/g, ",");
}

function explainGapRaw(
  fundName: string,
  fund: number | null | undefined,
  yardstickName: string,
  yard: number | null | undefined,
  periodWord: string,
): string {
  if (fund == null) return `There isn't enough NAV history to measure ${periodWord}.`;
  if (yard == null) return `${fundName} returned ${fmtPct(fund)} ${periodWord}. There's no comparable yardstick data for this window.`;
  const gap = (fund - yard) * 100;
  const abs = Math.abs(gap).toFixed(2);
  if (Math.abs(gap) < 0.1) return `${fundName} returned ${fmtPct(fund)} ${periodWord}, almost exactly in line with ${yardstickName} (${fmtPct(yard)}).`;
  return gap > 0
    ? `${fundName} returned ${fmtPct(fund)} ${periodWord} while ${yardstickName} moved ${fmtPct(yard)} — so it did ${abs} percentage points better.`
    : `${fundName} returned ${fmtPct(fund)} ${periodWord} while ${yardstickName} moved ${fmtPct(yard)} — so it trailed by ${abs} percentage points.`;
}

export function marketOrFund(fund: number | null | undefined, bench: number | null | undefined, cat: number | null | undefined): string | null {
  if (fund == null || fund >= 0) return null;
  const broad = (bench != null && bench < 0) || (cat != null && cat < 0);
  const lagging = (bench != null && fund < bench - 0.005) || (cat != null && fund < cat - 0.005);
  if (broad && !lagging) return "This fall looks like a broad market move — similar funds and the index fell too.";
  if (broad && lagging) return "The market fell, but this fund fell more than its yardstick — partly fund-specific.";
  if (!broad) return "The index and similar funds held up better, so this dip looks specific to the fund.";
  return null;
}
