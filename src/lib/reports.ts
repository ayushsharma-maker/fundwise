import "server-only";
import { todayIST, weekEndingFor } from "./dates";
import { db } from "./supabase";
import { getPortfolioAnalytics, getRecentNews, type FundAnalytics } from "./analytics";
import { generateReportWithGemini } from "./gemini";
import { finishJob, startJob } from "./pipeline";
import { TAG_INFO, type NewsTag } from "./sources/news";
import type { Period } from "./returns";

const pct = (v: number | null | undefined) => (v == null ? null : Math.round(v * 10000) / 100); // decimal -> % with 2dp

function fundPayload(f: FundAnalytics) {
  const r = (p: Period) => pct(f.returns[p]?.value);
  return {
    scheme_code: f.fund.scheme_code,
    name: f.fund.scheme_name,
    type: f.fund.role_label,
    category: f.fund.amfi_category,
    latest_nav: f.latestNav ? { value: f.latestNav.value, date: f.latestNav.date } : null,
    fund_return_pct: { week: r("1W"), month: r("1M"), year_to_date: r("YTD") },
    benchmark: f.benchmark && f.benchmark.provider !== "none"
      ? {
          name: f.benchmark.name,
          return_pct: { week: pct(f.benchmarkReturns["1W"]?.value), month: pct(f.benchmarkReturns["1M"]?.value), year_to_date: pct(f.benchmarkReturns.YTD?.value) },
          fund_minus_benchmark_pct_points: { week: pct(f.vsBenchmark["1W"]), month: pct(f.vsBenchmark["1M"]), year_to_date: pct(f.vsBenchmark.YTD) },
          note: f.benchmark.note,
        }
      : { name: f.benchmark?.name ?? f.fund.benchmark_stated ?? "Unknown", available: false, note: f.benchmark?.note ?? "No public benchmark data" },
    category_average: f.peerGroup
      ? {
          group: f.peerGroup.label,
          funds_in_average: f.categoryReturns["1M"].count,
          return_pct: { week: pct(f.categoryReturns["1W"].value), month: pct(f.categoryReturns["1M"].value), year_to_date: pct(f.categoryReturns.YTD.value) },
          fund_minus_category_pct_points: { week: pct(f.vsCategory["1W"]), month: pct(f.vsCategory["1M"]), year_to_date: pct(f.vsCategory.YTD) },
        }
      : null,
    fundwise_signal: f.signal,
  };
}

export async function buildReportInput() {
  const pa = await getPortfolioAnalytics();
  const news = await getRecentNews(25);
  const weekAgo = new Date(Date.now() - 8 * 86_400_000).toISOString();
  const recent = news.filter((n) => !n.published_at || n.published_at >= weekAgo).slice(0, 15);
  const { data: history } = await db()
    .from("weekly_reports").select("week_ending, overall_verdict, report_fund_summaries(scheme_code, fund_1w, signal)")
    .eq("status", "complete").order("week_ending", { ascending: false }).limit(4);

  const input = {
    report_for_week_ending: weekEndingFor(todayIST()),
    data_as_of: pa.asOf,
    recommended_verdict: pa.verdict,
    market: pa.market.map((m) => ({
      index: m.label, what_it_is: m.plain, latest_date: m.latest?.date ?? null,
      change_pct: { week: pct(m.returns["1W"]?.value), month: pct(m.returns["1M"]?.value), year_to_date: pct(m.returns.YTD?.value) },
    })),
    funds: pa.funds.map(fundPayload),
    news_this_week: recent.map((n) => ({
      headline: n.title, source: n.source_name, date: n.published_at?.slice(0, 10) ?? null,
      may_affect: (n.tags as NewsTag[]).map((t) => TAG_INFO[t]?.affects).filter(Boolean),
    })),
    previous_weeks: (history ?? []).map((h) => ({
      week_ending: h.week_ending,
      verdict: h.overall_verdict,
      fund_week_returns_pct: (h.report_fund_summaries as { scheme_code: number; fund_1w: number | null }[]).map((s) => ({ scheme_code: s.scheme_code, week: pct(s.fund_1w) })),
    })),
    definitions: {
      week: "latest NAV vs last NAV on/before 7 calendar days earlier",
      month: "latest NAV vs last NAV on/before the same date one month earlier",
      year_to_date: "latest NAV vs last NAV on/before 31 Dec of last year",
    },
  };
  return { pa, input };
}

/**
 * Generate (or regenerate) the report for the current week. Idempotent:
 * one row per week_ending (upsert), summaries replaced atomically per report.
 */
export async function generateWeeklyReport(opts: { trigger: "cron" | "manual" }) {
  const jobId = await startJob("weekly_report", opts.trigger);
  try {
    const { pa, input } = await buildReportInput();
    if (!pa.funds.length) throw new Error("No active funds — add a fund first.");
    const codes = pa.funds.map((f) => f.fund.scheme_code);
    const { report, raw, model } = await generateReportWithGemini(input, codes);

    const { data: row, error } = await db().from("weekly_reports").upsert({
      week_ending: input.report_for_week_ending,
      data_as_of: pa.asOf,
      status: "complete",
      overall_verdict: report.overall_verdict,
      rule_verdict: pa.verdict,
      overall_reason: report.overall_reason,
      market_summary: report.market_summary,
      model,
      trigger: opts.trigger,
      input_payload: input,
      raw_output: raw,
      error: null,
      generated_at: new Date().toISOString(),
    }, { onConflict: "week_ending" }).select("id").single();
    if (error) throw new Error(error.message);

    await db().from("report_fund_summaries").delete().eq("report_id", row.id);
    const summaries = pa.funds.map((f) => ({
      report_id: row.id,
      scheme_code: f.fund.scheme_code,
      scheme_name: f.fund.scheme_name,
      role_label: f.fund.role_label,
      summary: report.funds.find((x) => x.scheme_code === f.fund.scheme_code)!.summary,
      signal: f.signal,
      nav: f.latestNav?.value ?? null,
      nav_date: f.latestNav?.date ?? null,
      fund_1w: f.returns["1W"]?.value ?? null,
      fund_1m: f.returns["1M"]?.value ?? null,
      fund_ytd: f.returns.YTD?.value ?? null,
      bench_1w: f.benchmarkReturns["1W"]?.value ?? null,
      bench_1m: f.benchmarkReturns["1M"]?.value ?? null,
      bench_ytd: f.benchmarkReturns.YTD?.value ?? null,
      cat_1w: f.categoryReturns["1W"].value,
      cat_1m: f.categoryReturns["1M"].value,
      cat_ytd: f.categoryReturns.YTD.value,
      benchmark_name: f.benchmark?.name ?? null,
    }));
    const { error: e2 } = await db().from("report_fund_summaries").insert(summaries);
    if (e2) throw new Error(e2.message);
    await finishJob(jobId, "success", { week_ending: input.report_for_week_ending, report_id: row.id, model });
    return { ok: true as const, weekEnding: input.report_for_week_ending, reportId: row.id as string };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await finishJob(jobId, "failed", { error: msg });
    return { ok: false as const, error: msg };
  }
}

export type ReportListItem = {
  id: string; week_ending: string; data_as_of: string | null; overall_verdict: string | null; overall_reason: string | null;
  generated_at: string; trigger: string; model: string | null;
};

export async function listReports(): Promise<ReportListItem[]> {
  const { data } = await db().from("weekly_reports")
    .select("id, week_ending, data_as_of, overall_verdict, overall_reason, generated_at, trigger, model")
    .eq("status", "complete").order("week_ending", { ascending: false }).limit(52);
  return (data ?? []) as ReportListItem[];
}

export type ReportFundSummary = {
  scheme_code: number; scheme_name: string; role_label: string | null; summary: string; signal: string | null;
  nav: number | null; nav_date: string | null; fund_1w: number | null; fund_1m: number | null; fund_ytd: number | null;
  bench_1w: number | null; bench_1m: number | null; bench_ytd: number | null; cat_1w: number | null; cat_1m: number | null; cat_ytd: number | null;
  benchmark_name: string | null;
};

export async function getReport(weekEnding: string) {
  const { data } = await db().from("weekly_reports").select("*, report_fund_summaries(*)").eq("week_ending", weekEnding).maybeSingle();
  return data as (ReportListItem & { market_summary: string | null; rule_verdict: string | null; input_payload: unknown; report_fund_summaries: ReportFundSummary[] }) | null;
}
