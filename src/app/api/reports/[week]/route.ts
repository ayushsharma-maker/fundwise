import { fail, json, requireDb } from "@/lib/api";
import { getReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ week: string }> }) {
  const nodb = requireDb();
  if (nodb) return nodb;
  const { week } = await ctx.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return fail("Use YYYY-MM-DD", 400);
  const r = await getReport(week);
  return r ? json(r) : fail("No report for that week", 404);
}
