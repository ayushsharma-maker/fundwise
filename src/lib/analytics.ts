import "server-only";
// Read model: loads stored series from Supabase and computes every number the
// UI and Gemini see, deterministically, with source + date attached.
import { addDays, todayIST } from "./dates";
import { db, selectAll } from "./supabase";
import { isDebtCategory } from "./mapping";
import {
  computeAllReturns, excess, fundSignal, PERIODS, portfolioReturn, ruleVerdict,
  type Period, type Point, type ReturnResult, type Signal, type Verdict,
} from "./returns";
import { MARKET_INDICES, type BenchmarkRow, type FundRow, type PeerGroupRow } from "./types";

const LOOKBACK_DAYS = 420;

export type FundAnalytics = {
  fund: FundRow;
  isDebt: boolean;
  latestNav: Point | null;
  prevNav: Point | null;
  navSeries: Point[];
  returns: Record<Period, ReturnResult | null>;
  benchmark: BenchmarkRow | null;
  benchmarkSeries: Point[];
  benchmarkReturns: Record<Period, ReturnResult | null>;
  peerGroup: PeerGroupRow | null;
  categorySeries: Point[];
  categoryReturns: Record<Period, { value: number | null; count: number; asOf: string | null }>;
  vsBenchmark: Record<Period, number | null>;
  vsCategory: Record<Period, number | null>;
  yardstick: "benchmark" | "category" | "none";
  signal: Signal;
  value: number | null; // units × latest NAV
};

export type MarketIndex = {
  key: string;
  label: string;
  plain: string;
  series: Point[];
  latest: Point | null;
  returns: Record<Period, ReturnResult | null>;
  source: string;
};

export type PortfolioAnalytics = {
  funds: FundAnalytics[];
  asOf: string | null;
  hasHoldings: boolean;
  totalValue: number | null;
  totalInvested: number | null;
  portfolioReturns: Record<Period, number | null>;
  portfolioMethod: "value_weighted" | "equal_weighted";
  best: FundAnalytics | null;
  weakest: FundAnalytics | null;
  verdict: Verdict;
  health: { score: number; label: string; detail: string };
  market: MarketIndex[];
  lastRefresh: { at: string | null; status: string | null };
  portfolioSeries: { date: string; value: number }[];
};

async function loadNav(codes: number[], from: string) {
  if (!codes.length) return new Map<number, Point[]>();
  const rows = await selectAll<{ scheme_code: number; nav_date: string; nav: string }>((a, b) =>
    db().from("nav_history").select("scheme_code, nav_date, nav").in("scheme_code", codes).gte("nav_date", from)
      .order("scheme_code").order("nav_date").range(a, b),
  );
  const m = new Map<number, Point[]>();
  for (const r of rows) {
    if (!m.has(r.scheme_code)) m.set(r.scheme_code, []);
    m.get(r.scheme_code)!.push({ date: r.nav_date, value: Number(r.nav) });
  }
  return m;
}

async function loadBench(keys: string[], from: string) {
  if (!keys.length) return new Map<string, Point[]>();
  const rows = await selectAll<{ benchmark_key: string; value_date: string; close: string }>((a, b) =>
    db().from("benchmark_history").select("benchmark_key, value_date, close").in("benchmark_key", keys).gte("value_date", from)
      .order("benchmark_key").order("value_date").range(a, b),
  );
  const m = new Map<string, Point[]>();
  for (const r of rows) {
    if (!m.has(r.benchmark_key)) m.set(r.benchmark_key, []);
    m.get(r.benchmark_key)!.push({ date: r.value_date, value: Number(r.close) });
  }
  return m;
}

async function loadCategory(keys: string[], from: string) {
  const series = new Map<string, Point[]>();
  const rets = new Map<string, { as_of: string; period: Period; avg_return: string | null; member_count: number }[]>();
  if (!keys.length) return { series, rets };
  const [idxRows, retRows] = await Promise.all([
    selectAll<{ peer_group_key: string; value_date: string; value: string }>((a, b) =>
      db().from("category_index_history").select("peer_group_key, value_date, value").in("peer_group_key", keys).gte("value_date", from)
        .order("peer_group_key").order("value_date").range(a, b),
    ),
    db().from("category_returns").select("peer_group_key, as_of, period, avg_return, member_count").in("peer_group_key", keys)
      .order("as_of", { ascending: false }).limit(200),
  ]);
  for (const r of idxRows) {
    if (!series.has(r.peer_group_key)) series.set(r.peer_group_key, []);
    series.get(r.peer_group_key)!.push({ date: r.value_date, value: Number(r.value) });
  }
  for (const r of retRows.data ?? []) {
    if (!rets.has(r.peer_group_key)) rets.set(r.peer_group_key, []);
    rets.get(r.peer_group_key)!.push(r as never);
  }
  return { series, rets };
}

export async function getPortfolioAnalytics(): Promise<PortfolioAnalytics> {
  const from = addDays(todayIST(), -LOOKBACK_DAYS);
  const [{ data: fundRows, error }, { data: benchRows }, { data: groupRows }, { data: lastJob }] = await Promise.all([
    db().from("funds").select("*").eq("is_active", true).order("display_order").order("added_at"),
    db().from("benchmarks").select("*"),
    db().from("peer_groups").select("*"),
    db().from("job_runs").select("finished_at, status").in("job", ["daily_refresh", "manual_refresh", "weekly_report"])
      .not("finished_at", "is", null).order("finished_at", { ascending: false }).limit(1),
  ]);
  if (error) throw new Error(error.message);
  const funds = (fundRows ?? []) as FundRow[];
  const benchmarks = new Map(((benchRows ?? []) as BenchmarkRow[]).map((b) => [b.key, b]));
  const groups = new Map(((groupRows ?? []) as PeerGroupRow[]).map((g) => [g.key, g]));

  const benchKeys = [...new Set([...funds.map((f) => f.benchmark_key).filter(Boolean) as string[], ...MARKET_INDICES.map((m) => m.key)])];
  const groupKeys = [...new Set(funds.map((f) => f.peer_group_key).filter(Boolean) as string[])];
  const [navs, benches, cat] = await Promise.all([
    loadNav(funds.map((f) => f.scheme_code), from),
    loadBench(benchKeys, from),
    loadCategory(groupKeys, from),
  ]);

  const fa: FundAnalytics[] = funds.map((f) => {
    const navSeries = navs.get(f.scheme_code) ?? [];
    const latestNav = navSeries.at(-1) ?? null;
    const prevNav = navSeries.at(-2) ?? null;
    const asOf = latestNav?.date ?? todayIST();
    const returns = computeAllReturns(navSeries, asOf);
    const benchmark = f.benchmark_key ? benchmarks.get(f.benchmark_key) ?? null : null;
    const benchmarkSeries = f.benchmark_key ? benches.get(f.benchmark_key) ?? [] : [];
    const benchmarkReturns = computeAllReturns(benchmarkSeries, asOf);
    const peerGroup = f.peer_group_key ? groups.get(f.peer_group_key) ?? null : null;
    const catRows = f.peer_group_key ? cat.rets.get(f.peer_group_key) ?? [] : [];
    // use the category returns computed for this fund's as-of date (fallback: latest available)
    const categoryReturns = Object.fromEntries(
      PERIODS.map((p) => {
        const exact = catRows.find((r) => r.period === p && r.as_of === asOf) ?? catRows.find((r) => r.period === p);
        return [p, { value: exact?.avg_return != null ? Number(exact.avg_return) : null, count: exact?.member_count ?? 0, asOf: exact?.as_of ?? null }];
      }),
    ) as FundAnalytics["categoryReturns"];
    const vsBenchmark = Object.fromEntries(PERIODS.map((p) => [p, excess(returns[p]?.value, benchmarkReturns[p]?.value)])) as Record<Period, number | null>;
    const vsCategory = Object.fromEntries(PERIODS.map((p) => [p, excess(returns[p]?.value, categoryReturns[p].value)])) as Record<Period, number | null>;
    const hasBench = vsBenchmark["1M"] != null || vsBenchmark.YTD != null;
    const yardstick = hasBench ? "benchmark" : vsCategory["1M"] != null || vsCategory.YTD != null ? "category" : "none";
    const ys = yardstick === "benchmark" ? vsBenchmark : vsCategory;
    const isDebt = isDebtCategory(f.amfi_category);
    return {
      fund: f, isDebt, latestNav, prevNav, navSeries, returns, benchmark, benchmarkSeries, benchmarkReturns,
      peerGroup, categorySeries: f.peer_group_key ? cat.series.get(f.peer_group_key) ?? [] : [], categoryReturns,
      vsBenchmark, vsCategory, yardstick, signal: fundSignal(ys["1M"], ys.YTD, isDebt),
      value: f.units != null && latestNav ? Number(f.units) * latestNav.value : null,
    };
  });

  const asOf = fa.map((f) => f.latestNav?.date).filter(Boolean).sort().at(-1) ?? null;
  const hasHoldings = fa.some((f) => f.fund.units != null && Number(f.fund.units) > 0);
  const portfolioReturns = Object.fromEntries(
    PERIODS.map((p) => {
      if (hasHoldings) {
        return [p, portfolioReturn(fa.map((f) => ({ units: Number(f.fund.units ?? 0), series: f.navSeries })), p, asOf ?? todayIST())];
      }
      const vals = fa.map((f) => f.returns[p]?.value).filter((v): v is number => v != null);
      return [p, vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null];
    }),
  ) as Record<Period, number | null>;

  const ranked = fa.filter((f) => f.returns["1M"] != null).sort((a, b) => b.returns["1M"]!.value - a.returns["1M"]!.value);
  const signals = fa.map((f) => f.signal);
  const onTrack = signals.filter((s) => s === "on_track").length;
  const scored = signals.filter((s) => s !== "insufficient_data").length;
  const score = scored ? Math.round((onTrack / scored) * 100) : 0;

  const totalValue = hasHoldings ? fa.reduce((s, f) => s + (f.value ?? 0), 0) : null;
  const invested = fa.filter((f) => f.fund.invested_amount != null);
  const totalInvested = invested.length ? invested.reduce((s, f) => s + Number(f.fund.invested_amount), 0) : null;

  const { data: snaps } = await db().from("market_snapshots").select("index_key, as_of, close").order("as_of", { ascending: false }).limit(9);
  const market: MarketIndex[] = MARKET_INDICES.map((m) => {
    const series = benches.get(m.key) ?? [];
    const last = series.at(-1) ?? null;
    const snap = (snaps ?? []).find((x) => x.index_key === m.key && x.as_of === last?.date);
    const latest = last ? { date: last.date, value: snap?.close != null ? Number(snap.close) : last.value } : null;
    return {
      key: m.key, label: m.label, plain: m.plain, series, latest,
      returns: computeAllReturns(series, last?.date ?? todayIST()),
      source: m.key === "SMALLCAP100" ? "Yahoo Finance · SML100CASE.NS ETF price (proxy)" : `Yahoo Finance · ${benchmarks.get(m.key)?.symbol ?? m.key}`,
    };
  });

  return {
    funds: fa,
    asOf,
    hasHoldings,
    totalValue,
    totalInvested,
    portfolioReturns,
    portfolioMethod: hasHoldings ? "value_weighted" : "equal_weighted",
    best: ranked[0] ?? null,
    weakest: ranked.length > 1 ? ranked.at(-1)! : null,
    verdict: ruleVerdict(signals),
    health: {
      score,
      label: score >= 80 ? "Healthy" : score >= 60 ? "Mostly fine" : score >= 40 ? "Needs a look" : "Under pressure",
      detail: `${onTrack} of ${scored} funds are keeping pace with their yardstick over the last month and year-to-date.`,
    },
    market,
    lastRefresh: { at: lastJob?.[0]?.finished_at ?? null, status: lastJob?.[0]?.status ?? null },
    portfolioSeries: buildPortfolioSeries(fa, hasHoldings),
  };
}

/** Portfolio growth line for the dashboard chart (base 100, last ~6 months). */
function buildPortfolioSeries(fa: FundAnalytics[], weighted: boolean): { date: string; value: number }[] {
  const withData = fa.filter((f) => f.navSeries.length > 20);
  if (!withData.length) return [];
  const end = withData.map((f) => f.navSeries.at(-1)!.date).sort()[0];
  const start = addDays(end, -182);
  const dates = [...new Set(withData.flatMap((f) => f.navSeries.filter((p) => p.date >= start && p.date <= end).map((p) => p.date)))].sort();
  const bases = withData.map((f) => f.navSeries.find((p) => p.date >= start)?.value ?? null);
  const weights = withData.map((f, i) => (weighted ? Number(f.fund.units ?? 0) * (bases[i] ?? 0) : 1));
  const wsum = weights.reduce((a, b) => a + b, 0) || 1;
  const pointers = withData.map(() => 0);
  return dates.map((d) => {
    let v = 0;
    withData.forEach((f, i) => {
      while (pointers[i] + 1 < f.navSeries.length && f.navSeries[pointers[i] + 1].date <= d) pointers[i]++;
      const nav = f.navSeries[pointers[i]].date <= d ? f.navSeries[pointers[i]].value : bases[i]!;
      v += (weights[i] / wsum) * (nav / (bases[i] || nav)) * 100;
    });
    return { date: d, value: Math.round(v * 100) / 100 };
  });
}

export async function getRecentNews(limit = 20) {
  const { data } = await db().from("news_events").select("*").order("published_at", { ascending: false, nullsFirst: false }).limit(limit);
  return (data ?? []) as { id: string; url: string; title: string; source_name: string | null; published_at: string | null; provider: string; tags: string[] }[];
}

export async function getHistoricalSnapshots() {
  const { data } = await db().from("market_snapshots").select("*").order("as_of", { ascending: false }).limit(60);
  return data ?? [];
}
