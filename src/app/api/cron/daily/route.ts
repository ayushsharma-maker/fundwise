import { fail, isAuthorizedCron, json, requireDb } from "@/lib/api";
import { refreshAll } from "@/lib/pipeline";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Vercel Cron — daily NAV + benchmark + category + market + news refresh (idempotent). */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return fail("Unauthorized", 401);
  const nodb = requireDb();
  if (nodb) return nodb;
  const result = await refreshAll({ trigger: "cron", job: "daily_refresh" });
  return json(result, result.status === "failed" ? 502 : 200);
}
