import { fail, json, recentlyRan, requireDb } from "@/lib/api";
import { refreshAll } from "@/lib/pipeline";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Manual "Refresh data" button. Throttled to one run per 60 seconds. */
export async function POST() {
  const nodb = requireDb();
  if (nodb) return nodb;
  if (await recentlyRan(["manual_refresh", "daily_refresh"], 60)) return fail("A refresh ran less than a minute ago — please wait a moment.", 429);
  const result = await refreshAll({ trigger: "manual", job: "manual_refresh" });
  return json(result, result.status === "failed" ? 502 : 200);
}
