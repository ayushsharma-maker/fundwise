import "server-only";
// Data pipeline: fetch from external sources -> deterministic processing -> Supabase.
// Every step is idempotent (upserts keyed on natural keys), so jobs are safe to retry.
import { addDays, todayIST } from "./dates";
import { db, upsertChunked } from "./supabase";
import { fetchSchemeHistory, type SchemeHistory } from "./sources/mfapi";
import { fetchAmfiSchemes, type AmfiScheme } from "./sources/amfi";
import { fetchYahooDaily, fetchYahooQuote } from "./sources/yahoo";
import { fetchMacroNews } from "./sources/news";
import { mapLimit } from "./sources/http";
import { peerGroupFor, roleLabelFor, selectPeers, suggestBenchmark } from "./mapping";
import { combineSeries, computeAllReturns, mean, PERIODS, type Point } from "./returns";
import { MARKET_INDICES, type BenchmarkRow, type FundRow } from "./types";

const HISTORY_DAYS = 800; // ~2 years of NAVs kept per fund

type StepResult = { step: string; ok: boolean; detail?: string; count?: number };

export async function startJob(job: string, trigger: string) {
  const { data, error } = await db().from("job_runs").insert({ job, trigger }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function finishJob(id: string, status: "success" | "partial" | "failed", detail: unknown) {
  await db().from("job_runs").update({ status, finished_at: new Date().toISOString(), detail }).eq("id", id);
}

export async function getActiveFunds(): Promise<FundRow[]> {
  const { data, error } = await db().from("funds").select("*").eq("is_active", true).order("display_order").order("added_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as FundRow[];
}

export async function getBenchmarks(): Promise<BenchmarkRow[]> {
  const { data, error } = await db().from("benchmarks").select("*").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as BenchmarkRow[];
}

function navRows(code: number, series: Point[]) {
  const cutoff = addDays(todayIST(), -HISTORY_DAYS);
  return series.filter((p) => p.date >= cutoff).map((p) => ({ scheme_code: code, nav_date: p.date, nav: p.value, source: "mfapi", fetched_at: new Date().toISOString() }));
}

/** Fill metadata from MFAPI + AMFI and store NAV history for one fund. */
export async function syncFund(fund: Pick<FundRow, "scheme_code"> & Partial<FundRow>, amfi?: AmfiScheme[], hist?: SchemeHistory | null) {
  const h = hist ?? (await fetchSchemeHistory(fund.scheme_code));
  if (!h) throw new Error(`Scheme ${fund.scheme_code} not found on MFAPI`);
  const amfiRow = amfi?.find((s) => s.code === fund.scheme_code);
  const category = amfiRow?.category ?? h.meta.schemeCategory ?? null;
  const bench = suggestBenchmark(h.meta.schemeName, category);
  const group = peerGroupFor(h.meta.schemeName, category);
  const patch = {
    scheme_name: h.meta.schemeName,
    fund_house: h.meta.fundHouse,
    amfi_category: category,
    peer_group_key: group?.key ?? null,
    role_label: fund.role_label ?? roleLabelFor(h.meta.schemeName, category),
    benchmark_key: fund.benchmark_key ?? bench.key,
    benchmark_stated: fund.benchmark_stated ?? bench.stated,
  };
  const { error } = await db().from("funds").update(patch).eq("scheme_code", fund.scheme_code);
  if (error) throw new Error(error.message);
  // AMFI's NAVAll.txt is the official source and is often a day or two ahead of MFAPI:
  // append its latest NAV when it is newer than MFAPI's last point.
  const series = [...h.series];
  if (amfiRow?.nav && amfiRow.date && amfiRow.date > (series.at(-1)?.date ?? "")) {
    series.push({ date: amfiRow.date, value: amfiRow.nav });
  }
  const rows = navRows(fund.scheme_code, series);
  if (amfiRow?.nav && amfiRow.date && series.at(-1)?.date === amfiRow.date && amfiRow.date > (h.series.at(-1)?.date ?? "")) {
    rows[rows.length - 1].source = "amfi_navall";
  }
  await upsertChunked("nav_history", rows, "scheme_code,nav_date");
  return { ...fund, ...patch, series, group };
}

async function refreshBenchmark(b: BenchmarkRow): Promise<number> {
  if (b.provider === "none" || !b.symbol) return 0;
  let series = await fetchYahooDaily(b.symbol, "2y");
  if (b.provider === "yahoo_fx" && b.fx_symbol) series = combineSeries(series, await fetchYahooDaily(b.fx_symbol, "2y"));
  const rows = series.map((p) => ({ benchmark_key: b.key, value_date: p.date, close: p.value, source: b.provider === "yahoo_fx" ? `yahoo:${b.symbol}×${b.fx_symbol}` : `yahoo:${b.symbol}` }));
  await upsertChunked("benchmark_history", rows, "benchmark_key,value_date");
  return rows.length;
}

/** Equal-weighted chain-linked index of peers' daily returns, base 100. */
export function buildCategoryIndex(peers: Point[][], from: string): { date: string; value: number; count: number }[] {
  const maps = peers.map((s) => s.filter((p) => p.date >= from));
  const dates = [...new Set(maps.flatMap((s) => s.map((p) => p.date)))].sort();
  const idx = maps.map(() => 0);
  const last: (number | null)[] = maps.map(() => null);
  const out: { date: string; value: number; count: number }[] = [];
  let level = 100;
  for (const d of dates) {
    const rets: number[] = [];
    maps.forEach((s, i) => {
      while (idx[i] < s.length && s[idx[i]].date < d) idx[i]++;
      if (idx[i] < s.length && s[idx[i]].date === d) {
        if (last[i] != null) rets.push(s[idx[i]].value / (last[i] as number) - 1);
        last[i] = s[idx[i]].value;
      }
    });
    if (out.length === 0) {
      out.push({ date: d, value: level, count: rets.length || maps.filter((_, i) => last[i] != null).length });
      continue;
    }
    if (rets.length < Math.max(1, Math.ceil(maps.length / 2))) continue; // skip thin days
    level *= 1 + mean(rets).value!;
    out.push({ date: d, value: level, count: rets.length });
  }
  return out;
}

async function refreshPeerGroup(
  fund: { scheme_code: number; scheme_name: string; amfi_category: string | null; series: Point[] },
  amfi: AmfiScheme[],
) {
  const group = peerGroupFor(fund.scheme_name, fund.amfi_category);
  if (!group) return { key: null, members: 0 };
  const members = selectPeers(amfi, group, fund.scheme_code);
  await db().from("peer_groups").upsert({
    key: group.key, label: group.label, amfi_category: group.amfiCategory, name_filter: group.nameFilter,
    member_codes: members, updated_at: new Date().toISOString(),
  });
  const histories = (await mapLimit(members, 6, (c) => fetchSchemeHistory(c).catch(() => null))).filter(Boolean) as SchemeHistory[];
  const asOf = fund.series.at(-1)?.date;
  if (!asOf) return { key: group.key, members: histories.length };
  const per = histories.map((h) => computeAllReturns(h.series, asOf));
  const rows = PERIODS.map((p) => {
    const m = mean(per.map((r) => r[p]?.value));
    return { peer_group_key: group.key, as_of: asOf, period: p, avg_return: m.value, member_count: m.count, computed_at: new Date().toISOString() };
  });
  await upsertChunked("category_returns", rows, "peer_group_key,as_of,period");
  const from = addDays(asOf, -400);
  const index = buildCategoryIndex(histories.map((h) => h.series), from);
  await upsertChunked(
    "category_index_history",
    index.map((p) => ({ peer_group_key: group.key, value_date: p.date, value: p.value, member_count: p.count })),
    "peer_group_key,value_date",
  );
  return { key: group.key, members: histories.length };
}

async function refreshMarketSnapshots() {
  const out: string[] = [];
  for (const idx of MARKET_INDICES) {
    const { data, error } = await db()
      .from("benchmark_history").select("value_date, close").eq("benchmark_key", idx.key)
      .gte("value_date", addDays(todayIST(), -420)).order("value_date");
    if (error) throw new Error(error.message);
    const series = (data ?? []).map((r) => ({ date: r.value_date as string, value: Number(r.close) }));
    const asOf = series.at(-1)?.date;
    if (!asOf) continue;
    const r = computeAllReturns(series, asOf);
    let level = series.at(-1)!.value;
    if (idx.key === "SMALLCAP100") {
      // returns come from the ETF proxy; the displayed level is the real index quote
      level = (await fetchYahooQuote("^CNXSC").catch(() => null)) ?? level;
    }
    await db().from("market_snapshots").upsert({
      as_of: asOf, index_key: idx.key, close: level,
      change_1w: r["1W"]?.value ?? null, change_1m: r["1M"]?.value ?? null, change_ytd: r.YTD?.value ?? null,
      source: idx.key === "SMALLCAP100" ? "yahoo:SML100CASE.NS (ETF proxy)" : "yahoo",
    }, { onConflict: "as_of,index_key" });
    out.push(`${idx.key}@${asOf}`);
  }
  return out;
}

export async function refreshNews() {
  const { items, provider, error } = await fetchMacroNews();
  const rows = items.map((n) => ({
    url: n.url, title: n.title, source_name: n.sourceName, published_at: n.publishedAt, provider: n.provider, tags: n.tags,
  }));
  if (rows.length) await upsertChunked("news_events", rows, "url");
  return { count: rows.length, provider, error };
}

/** Full refresh used by the daily cron, the weekly cron and the "Refresh data" button. */
export async function refreshAll(opts: { trigger: string; job?: string; includeNews?: boolean }) {
  const jobId = await startJob(opts.job ?? "daily_refresh", opts.trigger);
  const steps: StepResult[] = [];
  const run = async (step: string, fn: () => Promise<{ detail?: string; count?: number } | void>) => {
    try {
      const r = (await fn()) || {};
      steps.push({ step, ok: true, ...r });
    } catch (e) {
      steps.push({ step, ok: false, detail: e instanceof Error ? e.message : String(e) });
    }
  };

  let amfi: AmfiScheme[] = [];
  await run("amfi_navall", async () => {
    amfi = await fetchAmfiSchemes();
    return { count: amfi.length };
  });

  const funds = await getActiveFunds();
  const synced: Awaited<ReturnType<typeof syncFund>>[] = [];
  await run("fund_nav", async () => {
    const res = await mapLimit(funds, 5, (f) => syncFund(f, amfi).catch((e: Error) => e));
    const errs = res.filter((r): r is Error => r instanceof Error);
    synced.push(...(res.filter((r) => !(r instanceof Error)) as Awaited<ReturnType<typeof syncFund>>[]));
    if (errs.length) throw new Error(errs.map((e) => e.message).join("; "));
    return { count: synced.length };
  });

  await run("benchmarks", async () => {
    const all = await getBenchmarks();
    const needed = new Set<string>([...MARKET_INDICES.map((m) => m.key), ...funds.map((f) => f.benchmark_key).filter(Boolean) as string[], ...synced.map((f) => f.benchmark_key).filter(Boolean) as string[]]);
    const res = await mapLimit(all.filter((b) => needed.has(b.key)), 4, (b) => refreshBenchmark(b).then((n) => `${b.key}:${n}`).catch((e: Error) => `${b.key}:ERR ${e.message}`));
    const failed = res.filter((r) => r.includes("ERR"));
    if (failed.length) throw new Error(failed.join("; "));
    return { detail: res.join(", ") };
  });

  if (amfi.length) {
    await run("category_averages", async () => {
      const res = await mapLimit(synced, 2, (f) => refreshPeerGroup(f, amfi).then((r) => `${r.key}:${r.members}`));
      return { detail: res.join(", ") };
    });
  }

  await run("market_snapshots", async () => ({ detail: (await refreshMarketSnapshots()).join(", ") }));

  if (opts.includeNews !== false) {
    await run("news", async () => {
      const r = await refreshNews();
      return { count: r.count, detail: r.provider + (r.error ? ` (primary failed: ${r.error})` : "") };
    });
  }

  const failed = steps.filter((s) => !s.ok).length;
  const status = failed === 0 ? "success" : failed === steps.length ? "failed" : "partial";
  await finishJob(jobId, status, { steps });
  return { jobId, status, steps };
}

/** Called when a fund is added from the UI: metadata, NAV history, benchmark and category data. */
export async function onboardFund(code: number) {
  const { data: fund, error } = await db().from("funds").select("*").eq("scheme_code", code).single();
  if (error) throw new Error(error.message);
  let amfi: AmfiScheme[] = [];
  try {
    amfi = await fetchAmfiSchemes();
  } catch {
    /* category average is optional; continue */
  }
  const synced = await syncFund(fund as FundRow, amfi);
  const notes: string[] = [];
  if (synced.benchmark_key) {
    const b = (await getBenchmarks()).find((x) => x.key === synced.benchmark_key);
    if (b) await refreshBenchmark(b).catch((e: Error) => notes.push(`benchmark: ${e.message}`));
  }
  if (amfi.length) await refreshPeerGroup(synced, amfi).catch((e: Error) => notes.push(`category: ${e.message}`));
  return { fund: synced, notes };
}
