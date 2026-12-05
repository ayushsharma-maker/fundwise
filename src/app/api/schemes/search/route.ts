import { fail, json } from "@/lib/api";
import { searchSchemes } from "@/lib/sources/mfapi";

export const dynamic = "force-dynamic";

/** Search AMFI schemes by name (via MFAPI). Prefers Direct-Growth plans. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3) return fail("Type at least 3 characters", 400);
  try {
    const results = await searchSchemes(q);
    const score = (n: string) => (/direct/i.test(n) ? 0 : 2) + (/growth/i.test(n) ? 0 : 1);
    return json({ results: results.sort((a, b) => score(a.schemeName) - score(b.schemeName)).slice(0, 12) });
  } catch (e) {
    return fail(`Scheme search is unavailable right now (${e instanceof Error ? e.message : e})`, 502);
  }
}
