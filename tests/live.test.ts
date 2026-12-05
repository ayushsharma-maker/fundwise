// Live integration tests against the real public data sources.
// Run with:  LIVE=1 npx vitest run tests/live.test.ts
import { describe, expect, it } from "vitest";
import { fetchSchemeHistory, searchSchemes } from "../src/lib/sources/mfapi";
import { fetchAmfiSchemes } from "../src/lib/sources/amfi";
import { fetchYahooDaily } from "../src/lib/sources/yahoo";
import { fetchMacroNews } from "../src/lib/sources/news";
import { peerGroupFor, selectPeers, suggestBenchmark } from "../src/lib/mapping";
import { combineSeries, computeAllReturns } from "../src/lib/returns";
import { daysBetween, todayIST } from "../src/lib/dates";

const live = process.env.LIVE ? describe : describe.skip;
const MEERA = [120716, 118989, 118778, 119016, 148381];

live("live data sources", () => {
  it("MFAPI returns recent NAV history for all five starter funds", async () => {
    for (const code of MEERA) {
      const h = await fetchSchemeHistory(code);
      expect(h, `scheme ${code}`).not.toBeNull();
      expect(h!.series.length).toBeGreaterThan(250);
      expect(daysBetween(h!.series.at(-1)!.date, todayIST())).toBeLessThan(10);
      const r = computeAllReturns(h!.series, h!.series.at(-1)!.date);
      expect(r["1W"]).not.toBeNull();
      expect(r["1M"]).not.toBeNull();
      expect(r.YTD).not.toBeNull();
      console.log(code, h!.meta.schemeName, h!.meta.schemeCategory, h!.series.at(-1), "1W", r["1W"]!.value.toFixed(4), "YTD", r.YTD!.value.toFixed(4));
    }
  }, 60_000);

  it("rejects an invalid scheme code", async () => {
    expect(await fetchSchemeHistory(9999999)).toBeNull();
  }, 20_000);

  it("search finds schemes by name", async () => {
    const r = await searchSchemes("nifty 50 index direct");
    expect(r.length).toBeGreaterThan(0);
  }, 20_000);

  it("AMFI NAVAll parses and builds peer groups for each starter fund", async () => {
    const all = await fetchAmfiSchemes();
    expect(all.length).toBeGreaterThan(5000);
    for (const code of MEERA) {
      const row = all.find((s) => s.code === code);
      const h = await fetchSchemeHistory(code);
      const cat = row?.category ?? h!.meta.schemeCategory;
      const g = peerGroupFor(h!.meta.schemeName, cat)!;
      const peers = selectPeers(all, g, code);
      console.log(code, cat, "->", g.key, peers.length, "peers", "bench", suggestBenchmark(h!.meta.schemeName, cat).key);
      expect(peers.length).toBeGreaterThanOrEqual(3);
    }
  }, 60_000);

  it("Yahoo returns index history for all market indices and benchmarks", async () => {
    for (const s of ["^NSEI", "NIFTYMIDCAP150.NS", "NIFTYSMLCAP250.NS", "SML100CASE.NS", "^GSPC", "USDINR=X"]) {
      const series = await fetchYahooDaily(s, "1y");
      expect(series.length, s).toBeGreaterThan(200);
    }
    const inr = combineSeries(await fetchYahooDaily("^GSPC", "1y"), await fetchYahooDaily("USDINR=X", "1y"));
    expect(inr.length).toBeGreaterThan(200);
  }, 60_000);

  it("news provider returns tagged macro headlines", async () => {
    const n = await fetchMacroNews();
    console.log("news provider", n.provider, n.items.length, n.items.slice(0, 3).map((i) => i.title));
    expect(n.items.length).toBeGreaterThan(3);
    expect(n.items.some((i) => i.tags.length > 0)).toBe(true);
  }, 30_000);
});
