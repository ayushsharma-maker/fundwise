import { fail, isAuthorizedCron, json, requireDb } from "@/lib/api";
import { refreshAll } from "@/lib/pipeline";
import { generateWeeklyReport } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Vercel Cron — every Saturday 02:30 UTC (08:00 IST): refresh all data, then
 * generate the Gemini report. Safe to retry: the report upserts on week_ending.
 */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return fail("Unauthorized", 401);
  const nodb = requireDb();
  if (nodb) return nodb;
  const refresh = await refreshAll({ trigger: "cron", job: "daily_refresh" });
  const report = await generateWeeklyReport({ trigger: "cron" });
  return json({ refresh, report }, report.ok ? 200 : 502);
}
