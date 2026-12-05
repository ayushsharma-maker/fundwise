import "server-only";
import { db, isDbConfigured } from "./supabase";
import { isGeminiConfigured, GEMINI_MODEL } from "./gemini";
import type { JobRunRow } from "./types";

export async function getSystemStatus() {
  const config = {
    supabase: isDbConfigured(),
    gemini: isGeminiConfigured(),
    geminiModel: GEMINI_MODEL,
    gnews: Boolean(process.env.GNEWS_API_KEY),
    cronSecret: Boolean(process.env.CRON_SECRET),
  };
  if (!config.supabase) return { config, jobs: [], freshness: null };
  const [jobs, navFresh, benchFresh, news, reports] = await Promise.all([
    db().from("job_runs").select("*").order("started_at", { ascending: false }).limit(15),
    db().from("nav_history").select("nav_date").order("nav_date", { ascending: false }).limit(1),
    db().from("benchmark_history").select("benchmark_key, value_date").order("value_date", { ascending: false }).limit(1),
    db().from("news_events").select("fetched_at, provider", { count: "exact" }).order("fetched_at", { ascending: false }).limit(1),
    db().from("weekly_reports").select("week_ending", { count: "exact" }).order("week_ending", { ascending: false }).limit(1),
  ]);
  return {
    config,
    jobs: (jobs.data ?? []) as JobRunRow[],
    freshness: {
      latestNavDate: navFresh.data?.[0]?.nav_date ?? null,
      latestIndexDate: benchFresh.data?.[0]?.value_date ?? null,
      newsCount: news.count ?? 0,
      newsProvider: news.data?.[0]?.provider ?? null,
      newsFetchedAt: news.data?.[0]?.fetched_at ?? null,
      reportCount: reports.count ?? 0,
      latestReportWeek: reports.data?.[0]?.week_ending ?? null,
    },
  };
}
