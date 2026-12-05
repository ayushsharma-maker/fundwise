import { describe, expect, it } from "vitest";
import { addDays, subtractMonths, previousYearEnd, weekEndingFor, fromDDMMYYYY, fromDDMonYYYY } from "../src/lib/dates";
import {
  computeReturn, computeAllReturns, valueOnOrBefore, excess, mean, combineSeries, portfolioReturn,
  fundSignal, ruleVerdict, rebase, type Point,
} from "../src/lib/returns";

// Build a business-day series with a given daily growth factor
function series(start: string, days: number, startValue = 100, daily = 0.001, skipWeekends = true): Point[] {
  const out: Point[] = [];
  let v = startValue;
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i);
    const dow = new Date(d + "T00:00:00Z").getUTCDay();
    if (skipWeekends && (dow === 0 || dow === 6)) continue;
    out.push({ date: d, value: v });
    v = v * (1 + daily);
  }
  return out;
}

describe("dates", () => {
  it("parses source date formats", () => {
    expect(fromDDMMYYYY("02-12-2026")).toBe("2026-12-02");
    expect(fromDDMonYYYY("04-Dec-2026")).toBe("2026-12-04");
    expect(fromDDMonYYYY("garbage")).toBeNull();
  });
  it("subtracts months with month-end clamping", () => {
    expect(subtractMonths("2026-03-31", 1)).toBe("2026-02-28");
    expect(subtractMonths("2024-03-31", 1)).toBe("2024-02-29");
    expect(subtractMonths("2026-01-15", 1)).toBe("2025-12-15");
  });
  it("computes YTD base and week ending Saturday", () => {
    expect(previousYearEnd("2026-12-04")).toBe("2025-12-31");
    expect(weekEndingFor("2026-12-05")).toBe("2026-12-05"); // Saturday
    expect(weekEndingFor("2026-12-04")).toBe("2026-12-05"); // Friday -> next day
    expect(weekEndingFor("2026-12-06")).toBe("2026-12-12"); // Sunday -> next Saturday
  });
});

describe("valueOnOrBefore", () => {
  const s: Point[] = [
    { date: "2026-11-27", value: 10 },
    { date: "2026-11-30", value: 11 },
    { date: "2026-12-01", value: 12 },
  ];
  it("returns exact or previous observation (handles weekends/holidays)", () => {
    expect(valueOnOrBefore(s, "2026-11-30")?.value).toBe(11);
    expect(valueOnOrBefore(s, "2026-11-29")?.value).toBe(10); // Sunday -> Friday
    expect(valueOnOrBefore(s, "2026-11-01")).toBeNull();
  });
});

describe("computeReturn", () => {
  const s = series("2025-11-01", 420, 100, 0.001);
  const asOf = s.at(-1)!.date;

  it("week-on-week return uses value on/before asOf-7", () => {
    const r = computeReturn(s, "1W", asOf)!;
    const base = valueOnOrBefore(s, addDays(asOf, -7))!;
    expect(r.startDate).toBe(base.date);
    expect(r.value).toBeCloseTo(s.at(-1)!.value / base.value - 1, 12);
  });

  it("YTD uses last value on/before 31 Dec of previous year", () => {
    const r = computeReturn(s, "YTD", "2026-06-15")!;
    expect(r.startDate <= "2025-12-31").toBe(true);
    expect(r.startDate >= "2025-12-29").toBe(true);
  });

  it("exact known numbers: 100 -> 110 is +10%", () => {
    const pts: Point[] = [
      { date: "2026-11-27", value: 100 },
      { date: "2026-12-04", value: 110 },
    ];
    expect(computeReturn(pts, "1W", "2026-12-04")!.value).toBeCloseTo(0.1, 12);
  });

  it("returns null when history is insufficient", () => {
    const short = series("2026-11-20", 15);
    expect(computeReturn(short, "YTD", short.at(-1)!.date)).toBeNull();
    expect(computeReturn(short, "1M", short.at(-1)!.date)).toBeNull();
    expect(computeReturn([], "1W", "2026-12-04")).toBeNull();
  });

  it("returns null when the end value is stale", () => {
    const pts: Point[] = [
      { date: "2026-11-01", value: 100 },
      { date: "2026-11-10", value: 101 },
    ];
    expect(computeReturn(pts, "1W", "2026-12-04")).toBeNull();
  });

  it("returns null when the base value is too far from the window start (data gap)", () => {
    const pts: Point[] = [
      { date: "2026-10-01", value: 100 },
      { date: "2026-12-04", value: 105 },
    ];
    expect(computeReturn(pts, "1W", "2026-12-04")).toBeNull();
  });

  it("computeAllReturns returns all periods", () => {
    const all = computeAllReturns(s, asOf);
    expect(all["1W"]).not.toBeNull();
    expect(all["1M"]).not.toBeNull();
    expect(all.YTD).not.toBeNull();
    expect(all["1M"]!.value).toBeGreaterThan(all["1W"]!.value);
  });
});

describe("comparisons", () => {
  it("excess is fund minus yardstick, null-safe", () => {
    expect(excess(0.05, 0.03)).toBeCloseTo(0.02);
    expect(excess(null, 0.03)).toBeNull();
  });
  it("mean ignores missing values and reports count", () => {
    expect(mean([0.01, null, 0.03])).toEqual({ value: 0.02, count: 2 });
    expect(mean([])).toEqual({ value: null, count: 0 });
  });
  it("combineSeries converts USD index to INR", () => {
    const idx: Point[] = [{ date: "2026-12-01", value: 100 }, { date: "2026-12-02", value: 110 }];
    const fx: Point[] = [{ date: "2026-12-01", value: 80 }];
    expect(combineSeries(idx, fx)).toEqual([{ date: "2026-12-01", value: 8000 }, { date: "2026-12-02", value: 8800 }]);
  });
  it("portfolio return is value-weighted by units", () => {
    const a: Point[] = [{ date: "2026-11-27", value: 10 }, { date: "2026-12-04", value: 11 }]; // +10%
    const b: Point[] = [{ date: "2026-11-27", value: 100 }, { date: "2026-12-04", value: 100 }]; // 0%
    // 100 units of A (₹1000) + 10 units of B (₹1000) => +5%
    expect(portfolioReturn([{ units: 100, series: a }, { units: 10, series: b }], "1W", "2026-12-04")).toBeCloseTo(0.05, 12);
  });
  it("rebase starts at 100", () => {
    const r = rebase([{ date: "a", value: 50 }, { date: "b", value: 75 }], "a");
    expect(r.map((p) => p.value)).toEqual([100, 150]);
  });
});

describe("signals and verdict", () => {
  it("classifies funds", () => {
    expect(fundSignal(0.01, 0.02)).toBe("on_track");
    expect(fundSignal(-0.015, 0.01)).toBe("watch");
    expect(fundSignal(-0.03, -0.01)).toBe("lagging");
    expect(fundSignal(null, null)).toBe("insufficient_data");
    expect(fundSignal(-0.003, -0.001, true)).toBe("lagging"); // debt uses tighter thresholds
  });
  it("derives the overall verdict", () => {
    expect(ruleVerdict(["on_track", "on_track", "insufficient_data"])).toBe("No action needed");
    expect(ruleVerdict(["on_track", "watch"])).toBe("One fund worth watching");
    expect(ruleVerdict(["lagging", "watch", "on_track"])).toBe("Consider reviewing your allocation");
  });
});
