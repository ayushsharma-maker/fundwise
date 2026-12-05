// Source-mapping layer: scheme -> benchmark, scheme -> category peer group,
// scheme -> friendly label. Works for any scheme code a user adds.
import { type AmfiScheme, isDirectGrowth, normaliseCategory } from "./sources/amfi";
import { daysBetween } from "./dates";

export type PeerGroupDef = {
  key: string;
  label: string;
  amfiCategory: string;
  nameFilter: string | null; // regex source, case-insensitive
};

// International (US) funds are compared with all US-equity funds/FoFs, since
// only one or two schemes track exactly the S&P 500 or Nasdaq-100.
const US_FILTER = "s\\s*&\\s*p\\s*500|nasdaq|\\bus\\b|u\\.s\\.|america";

const INDEX_TRACKERS: { re: RegExp; bench: string; label: string; filter: string }[] = [
  { re: /nifty\s*next\s*50/i, bench: "NIFTYNEXT50", label: "Nifty Next 50 index funds", filter: "nifty\\s*next\\s*50" },
  { re: /nifty\s*50\b(?!\s*(equal|value|momentum|quality|low|alpha|shariah|arbitrage))/i, bench: "NIFTY50", label: "Nifty 50 index funds", filter: "nifty\\s*50\\s*index" },
  { re: /nifty\s*100\b(?!\s*(equal|low|quality|alpha|esg))/i, bench: "NIFTY100", label: "Nifty 100 index funds", filter: "nifty\\s*100\\s*index" },
  { re: /midcap\s*150\b(?!\s*(momentum|quality))/i, bench: "MIDCAP150", label: "Nifty Midcap 150 index funds", filter: "midcap\\s*150\\s*index" },
  { re: /smallcap\s*250\b(?!\s*(momentum|quality))/i, bench: "SMALLCAP250", label: "Nifty Smallcap 250 index funds", filter: "smallcap\\s*250\\s*index" },
  { re: /nifty\s*500\b(?!\s*(momentum|value|quality|equal|multicap|low))/i, bench: "NIFTY500", label: "Nifty 500 index funds", filter: "nifty\\s*500\\s*index" },
  { re: /nifty\s*bank\b/i, bench: "NIFTYBANK", label: "Nifty Bank index funds", filter: "nifty\\s*bank" },
  { re: /s\s*&\s*p\s*500/i, bench: "SP500_INR", label: "US equity funds", filter: US_FILTER },
  { re: /nasdaq\s*-?\s*100/i, bench: "NASDAQ100_INR", label: "US equity funds", filter: US_FILTER },
];

const CATEGORY_BENCH: [RegExp, string, string][] = [
  [/large cap fund/i, "NIFTY100", "Nifty 100 TRI"],
  [/large & mid cap/i, "NIFTY500", "Nifty LargeMidcap 250 TRI (Nifty 500 used as closest free index)"],
  [/mid cap fund/i, "MIDCAP150", "Nifty Midcap 150 TRI"],
  [/small cap fund/i, "SMALLCAP250", "Nifty Smallcap 250 TRI"],
  [/(flexi cap|multi cap|focused|elss|value fund|contra|dividend yield)/i, "NIFTY500", "Nifty 500 TRI"],
  [/(short duration|short term)/i, "CRISIL_SHORT", "CRISIL Short Duration Debt A-II Index"],
  [/(fof overseas|investing overseas)/i, "SP500_INR", "Global index (S&P 500 in ₹ used as default)"],
];

export function isDebtCategory(category: string | null | undefined): boolean {
  return /(debt|income|liquid|gilt|money market|overnight|duration|bond|credit risk|floater|floating)/i.test(category ?? "");
}

export function isIndexLike(name: string, category: string | null | undefined): boolean {
  return /index|etf|fof|fund of fund/i.test(`${name} ${category ?? ""}`);
}

export function suggestBenchmark(name: string, category: string | null): { key: string | null; stated: string | null } {
  if (isIndexLike(name, category)) {
    for (const t of INDEX_TRACKERS) if (t.re.test(name)) return { key: t.bench, stated: `${t.label.replace(/ (index )?funds$/, "")} TRI` };
  }
  const cat = category ?? "";
  for (const [re, key, stated] of CATEGORY_BENCH) if (re.test(cat)) return { key, stated };
  if (isDebtCategory(cat)) return { key: null, stated: "CRISIL debt index (not publicly available)" };
  // Last resort for equity: broad market
  if (/equity/i.test(cat)) return { key: "NIFTY500", stated: "Nifty 500 TRI (default)" };
  return { key: null, stated: null };
}

export function roleLabelFor(name: string, category: string | null): string {
  const c = category ?? "";
  if (/s\s*&\s*p|nasdaq|overseas|global|international|us\b/i.test(`${name} ${c}`)) return "International";
  if (/index/i.test(c) || /index fund/i.test(name)) {
    if (/midcap/i.test(name)) return "Mid-cap index";
    if (/smallcap/i.test(name)) return "Small-cap index";
    return "Large-cap index";
  }
  if (/large & mid/i.test(c)) return "Large & mid-cap";
  if (/large cap/i.test(c)) return "Large-cap";
  if (/mid cap/i.test(c)) return "Mid-cap";
  if (/small cap/i.test(c)) return "Small-cap";
  if (/flexi|multi/i.test(c)) return "Flexi / multi-cap";
  if (/elss/i.test(c)) return "Tax saver (ELSS)";
  if (isDebtCategory(c)) return "Debt";
  if (/hybrid/i.test(c)) return "Hybrid";
  return c.split(" - ").pop() ?? "Fund";
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function peerGroupFor(name: string, category: string | null): PeerGroupDef | null {
  if (!category) return null;
  const norm = normaliseCategory(category);
  if (isIndexLike(name, norm)) {
    for (const t of INDEX_TRACKERS) {
      if (t.re.test(name)) return { key: `idx-${slug(t.label)}`, label: t.label, amfiCategory: "Index funds / FoFs (any)", nameFilter: t.filter };
    }
  }
  return { key: `cat-${slug(norm)}`, label: norm.split(" - ").pop() ?? norm, amfiCategory: norm, nameFilter: null };
}

/**
 * Pick up to `max` peers: Direct-Growth schemes in the same normalised AMFI
 * category (or matching the index name), with a NAV published in the last
 * 7 days of the file, oldest scheme codes first (= longest track record).
 * The user's own fund is excluded so the comparison is "vs. peers".
 */
export function selectPeers(all: AmfiScheme[], group: PeerGroupDef, excludeCode: number, max = 12): number[] {
  const latest = all.reduce((m, s) => (s.date && s.date > m ? s.date : m), "0000-00-00");
  const re = group.nameFilter ? new RegExp(group.nameFilter, "i") : null;
  const seenNames = new Set<string>();
  return all
    .filter((s) => s.code !== excludeCode && isDirectGrowth(s))
    .filter((s) => s.date && daysBetween(s.date, latest) <= 7)
    .filter((s) =>
      re
        ? re.test(s.name) &&
          /(index|fof|fund of fund|overseas)/i.test(`${s.category} ${s.name}`) &&
          !/treasury|bond|debt|gilt/i.test(s.name) &&
          !/etf\b/i.test(s.name.replace(/etfs?\s+(fof|fund of fund)/i, ""))
        : s.category === group.amfiCategory,
    )
    .sort((a, b) => a.code - b.code)
    .filter((s) => {
      const k = s.name.toLowerCase().replace(/\s+/g, " ");
      if (seenNames.has(k)) return false;
      seenNames.add(k);
      return true;
    })
    .slice(0, max)
    .map((s) => s.code);
}
