import { fail, json } from "@/lib/api";
import { daysBetween, todayIST } from "@/lib/dates";
import { peerGroupFor, roleLabelFor, suggestBenchmark } from "@/lib/mapping";
import { fetchSchemeHistory } from "@/lib/sources/mfapi";

export const dynamic = "force-dynamic";

/** Validate a scheme code and preview what FUNDWISE will track for it. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  if (!/^\d{3,7}$/.test(code)) return fail("A scheme code is a 3–7 digit number, e.g. 120716.", 400);
  let h;
  try {
    h = await fetchSchemeHistory(Number(code));
  } catch {
    return fail("Could not reach the mutual fund data service (MFAPI). Please try again.", 502);
  }
  if (!h) return fail(`No scheme found with code ${code}. Check the code on your account statement or mfapi.in.`, 404);
  const latest = h.series.at(-1)!;
  const stale = daysBetween(latest.date, todayIST()) > 10;
  const bench = suggestBenchmark(h.meta.schemeName, h.meta.schemeCategory);
  return json({
    schemeCode: h.meta.schemeCode,
    schemeName: h.meta.schemeName,
    fundHouse: h.meta.fundHouse,
    category: h.meta.schemeCategory,
    latestNav: latest,
    historyPoints: h.series.length,
    firstDate: h.series[0].date,
    stale,
    warning: stale ? `The latest NAV is from ${latest.date}. This scheme may be closed or merged.` : /idcw|dividend/i.test(h.meta.schemeName) ? "This is an IDCW (dividend) plan — NAV drops when payouts happen, so returns can look lower than the Growth plan." : null,
    suggestedBenchmark: bench,
    roleLabel: roleLabelFor(h.meta.schemeName, h.meta.schemeCategory),
    peerGroup: peerGroupFor(h.meta.schemeName, h.meta.schemeCategory)?.label ?? null,
  });
}
