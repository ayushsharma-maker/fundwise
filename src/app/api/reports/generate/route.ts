import { fail, json, lastFinished, recentlyRan, requireDb } from "@/lib/api";
import { isGeminiConfigured } from "@/lib/gemini";
import { refreshAll } from "@/lib/pipeline";
import { generateWeeklyReport } from "@/lib/reports";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Manual report generation (same code path as the Saturday cron). */
export async function POST() {
  const nodb = requireDb();
  if (nodb) return nodb;
  if (!isGeminiConfigured()) return fail("Gemini is not configured on the server (GEMINI_API_KEY).", 503);
  if (await recentlyRan(["weekly_report"], 45)) return fail("A report is already being generated — try again in a minute.", 429);
  const last = await lastFinished(["daily_refresh", "manual_refresh"]);
  if (!last || Date.now() - new Date(last).getTime() > 12 * 3_600_000) {
    await refreshAll({ trigger: "manual", job: "manual_refresh" });
  }
  const r = await generateWeeklyReport({ trigger: "manual" });
  return r.ok ? json(r) : fail(r.error, 502);
}
