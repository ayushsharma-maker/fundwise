import { describe, expect, it } from "vitest";
import { normaliseCategory, parseNavAll, isDirectGrowth } from "../src/lib/sources/amfi";
import { peerGroupFor, selectPeers, suggestBenchmark, roleLabelFor, isDebtCategory } from "../src/lib/mapping";
import { parseGoogleRss, tagHeadline } from "../src/lib/sources/news";
import { countSentences } from "../src/lib/text";

const NAVALL = `Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Plan;Option;Net Asset Value;Date

Open Ended Schemes(Equity Scheme - Mid Cap Fund)

HDFC Mutual Fund

118989;INF179K01XQ0;-;HDFC Mid Cap Fund;Direct Plan;Growth Option;231.595;04-Dec-2026
118990;INF179K01XR8;-;HDFC Mid Cap Fund;Direct Plan;IDCW Option;80.1;04-Dec-2026
100001;X;-;Old Mid Cap Fund;Direct Plan;Growth Option;50.0;04-Dec-2026
100002;X;-;Dead Mid Cap Fund;Direct Plan;Growth Option;50.0;01-Jan-2024
100003;X;-;Some Mid Cap Fund;Regular Plan;Growth Option;50.0;04-Dec-2026

Open Ended Schemes(Equity Schemes - Mid Cap Fund)

100004;X;-;Legacy Header Mid Cap Fund;Direct Plan;Growth;40.0;03-Dec-2026

Open Ended Schemes(Other Scheme - Index Funds)

120716;X;-;UTI Nifty 50 Index Fund;Direct Plan;Growth;181.04;04-Dec-2026
120800;X;-;ABC Nifty 50 Index Fund;Direct Plan;Growth;20.1;04-Dec-2026
120801;X;-;ABC Nifty Next 50 Index Fund;Direct Plan;Growth;20.1;04-Dec-2026
`;

describe("AMFI parsing + category normalisation", () => {
  const all = parseNavAll(NAVALL);
  it("parses schemes with categories", () => {
    expect(all.length).toBe(9);
    expect(all[0]).toMatchObject({ code: 118989, category: "Equity Scheme - Mid Cap Fund", nav: 231.595, date: "2026-12-04" });
  });
  it("normalises legacy 'Equity Schemes' headers", () => {
    expect(normaliseCategory("Open Ended Schemes(Equity Schemes - Mid Cap Fund)")).toBe("Equity Scheme - Mid Cap Fund");
    expect(all.find((s) => s.code === 100004)!.category).toBe("Equity Scheme - Mid Cap Fund");
  });
  it("identifies direct growth plans", () => {
    expect(isDirectGrowth(all[0])).toBe(true);
    expect(isDirectGrowth(all[1])).toBe(false);
    expect(isDirectGrowth(all.find((s) => s.code === 100003)!)).toBe(false);
  });
  it("selects active direct-growth peers in the same category, excluding self", () => {
    const g = peerGroupFor("HDFC Mid Cap Fund - Direct Plan - Growth Option", "Equity Scheme - Mid Cap Fund")!;
    expect(selectPeers(all, g, 118989)).toEqual([100001, 100004]);
  });
  it("index funds are compared with funds tracking the same index", () => {
    const g = peerGroupFor("UTI Nifty 50 Index Fund - Direct Plan - Growth", "Other Scheme - Index Funds")!;
    expect(g.key).toBe("idx-nifty-50-index-funds");
    expect(selectPeers(all, g, 120716)).toEqual([120800]);
  });
});

describe("benchmark mapping", () => {
  it.each([
    ["UTI Nifty 50 Index Fund - Direct Plan - Growth", "Other Scheme - Index Funds", "NIFTY50"],
    ["UTI Nifty Next 50 Index Fund - Direct", "Other Scheme - Index Funds", "NIFTYNEXT50"],
    ["HDFC Mid Cap Fund - Direct Plan", "Equity Scheme - Mid Cap Fund", "MIDCAP150"],
    ["Nippon India Small Cap Fund - Direct Plan", "Equity Scheme - Small Cap Fund", "SMALLCAP250"],
    ["Parag Parikh Flexi Cap Fund - Direct", "Equity Scheme - Flexi Cap Fund", "NIFTY500"],
    ["Axis Bluechip Fund - Direct", "Equity Scheme - Large Cap Fund", "NIFTY100"],
    ["HDFC Short Term Fund - Direct", "Debt Scheme - Short Duration Fund", "CRISIL_SHORT"],
    ["Motilal Oswal S&P 500 Index Fund - Direct", "Other Scheme - FoF Overseas", "SP500_INR"],
    ["Motilal Oswal Nasdaq 100 FOF - Direct", "Other Scheme - FoF Overseas", "NASDAQ100_INR"],
  ])("%s -> %s", (name, cat, key) => {
    expect(suggestBenchmark(name, cat).key).toBe(key);
  });
  it("liquid funds have no public benchmark", () => {
    expect(suggestBenchmark("X Liquid Fund", "Debt Scheme - Liquid Fund").key).toBeNull();
    expect(isDebtCategory("Debt Scheme - Liquid Fund")).toBe(true);
  });
  it("friendly labels", () => {
    expect(roleLabelFor("HDFC Mid Cap Fund", "Equity Scheme - Mid Cap Fund")).toBe("Mid-cap");
    expect(roleLabelFor("Motilal Oswal S&P 500 Index Fund", "Other Scheme - FoF Overseas")).toBe("International");
  });
});

describe("news", () => {
  it("tags headlines with affected fund categories", () => {
    expect(tagHeadline("RBI holds repo rate, bond yields ease")).toContain("rates");
    expect(tagHeadline("Smallcap index slumps as FIIs sell")).toEqual(expect.arrayContaining(["midsmall", "flows"]));
    expect(tagHeadline("Rupee hits record low against dollar")).toContain("currency");
  });
  it("parses Google News RSS", () => {
    const xml = `<rss><channel><item><title>Sensex jumps 500 pts - Economic Times</title><link>https://example.com/a</link><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><source url="https://et.com">Economic Times</source></item></channel></rss>`;
    const items = parseGoogleRss(xml);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: "Sensex jumps 500 pts", sourceName: "Economic Times", url: "https://example.com/a" });
    expect(items[0].tags).toContain("largecap");
  });
});

describe("Gemini output validation helper", () => {
  it("counts sentences, ignoring decimals and abbreviations", () => {
    expect(countSentences("The fund rose 1.25% this week. It beat the Nifty 50 by 0.4 points. This coincided with FII buying.")).toBe(3);
    expect(countSentences("It fell vs. its index. Two.")).toBe(2);
  });
});
