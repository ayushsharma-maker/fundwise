// AMFI NAVAll.txt — official daily NAV file with every scheme grouped by
// SEBI category. Used to (1) validate scheme codes, (2) read the official
// category, (3) build the peer group for "category average".
import { fromDDMonYYYY } from "../dates";
import { fetchWithRetry } from "./http";

const URL = "https://portal.amfiindia.com/spages/NAVAll.txt";

export type AmfiScheme = {
  code: number;
  name: string;
  plan: string; // "Direct Plan" | "Regular Plan" | ""
  option: string; // "Growth" | "IDCW Option" ...
  nav: number | null;
  date: string | null;
  category: string; // normalised e.g. "Equity Scheme - Mid Cap Fund"
  rawCategory: string;
};

/** AMFI publishes legacy + new headers ("Equity Schemes - X" vs "Equity Scheme - X"). Normalise. */
// Legacy AMFI headers -> current SEBI category names, so both sets of
// headers in NAVAll.txt merge into one peer universe.
const ALIASES: [RegExp, string][] = [
  [/^Income\/Debt Oriented Schemes? - Short Term Fund$/i, "Debt Scheme - Short Duration Fund"],
  [/^Income\/Debt Oriented Schemes? - Ultra Short Term Fund$/i, "Debt Scheme - Ultra Short Duration Fund"],
  [/^Income\/Debt Oriented Schemes? - Ultra Short to Short Term Fund$/i, "Debt Scheme - Low Duration Fund"],
  [/^Income\/Debt Oriented Schemes? - Medium Term Fund$/i, "Debt Scheme - Medium Duration Fund"],
  [/^Income\/Debt Oriented Schemes? - Medium to Long Term Fund$/i, "Debt Scheme - Medium to Long Duration Fund"],
  [/^Income\/Debt Oriented Schemes? - Long Term Fund$/i, "Debt Scheme - Long Duration Fund"],
  [/^Income\/Debt Oriented Schemes? - Dynamic Term Fund$/i, "Debt Scheme - Dynamic Bond"],
  [/^Income\/Debt Oriented Schemes? - Banking and PSU Debt Fund$/i, "Debt Scheme - Banking and PSU Fund"],
  [/^Income\/Debt Oriented Schemes? - Floating Interest Rates Fund$/i, "Debt Scheme - Floater Fund"],
  [/^Income\/Debt Oriented Schemes? - (Liquid Fund|Money Market Fund|Overnight Fund|Corporate Bond Fund|Credit Risk Fund|Gilt Fund)$/i, "Debt Scheme - $1"],
  [/^Equity Scheme - ELSS.*$/i, "Equity Scheme - ELSS"],
  [/^Equity Scheme - (Sectoral|Thematic) Fund$/i, "Equity Scheme - Sectoral/ Thematic"],
  [/^Hybrid Scheme - Balanced Advantage Fund\/ Dynamic Asset Allocation$/i, "Hybrid Scheme - Dynamic Asset Allocation or Balanced Advantage"],
  [/^Hybrid Scheme - Equity Savings Fund$/i, "Hybrid Scheme - Equity Savings"],
  [/^Hybrid Scheme - Multi Asset Allocation Fund$/i, "Hybrid Scheme - Multi Asset Allocation"],
  [/^Overseas Fund of Funds - Fund of Funds investing overseas$/i, "Other Scheme - FoF Overseas"],
];

export function normaliseCategory(raw: string): string {
  let c = raw
    .replace(/^(Open|Close|Interval) Ended Schemes\s*\(/i, "")
    .replace(/\)\s*$/, "")
    .replace(/Equity Schemes/i, "Equity Scheme")
    .replace(/Hybrid Schemes/i, "Hybrid Scheme")
    .replace(/\s+/g, " ")
    .trim();
  for (const [re, to] of ALIASES) {
    if (re.test(c)) {
      c = c.replace(re, to);
      break;
    }
  }
  return c;
}

export function parseNavAll(text: string): AmfiScheme[] {
  const out: AmfiScheme[] = [];
  let category = "";
  let rawCategory = "";
  for (const line of text.split(/\r?\n/)) {
    const l = line.trim();
    if (!l) continue;
    if (/^(Open|Close|Interval) Ended Schemes/i.test(l)) {
      rawCategory = l;
      category = normaliseCategory(l);
      continue;
    }
    const parts = l.split(";");
    if (parts.length < 8 || !/^\d+$/.test(parts[0])) continue;
    // New format: code;isin1;isin2;name;plan;option;nav;date   (old format has 6 cols)
    const code = Number(parts[0]);
    const name = parts[3]?.trim() ?? "";
    const plan = parts[4]?.trim() ?? "";
    const option = parts[5]?.trim() ?? "";
    const nav = Number(parts[6]);
    out.push({
      code,
      name,
      plan,
      option,
      nav: Number.isFinite(nav) && nav > 0 ? nav : null,
      date: fromDDMonYYYY(parts[7] ?? ""),
      category,
      rawCategory,
    });
  }
  return out;
}

let cache: { at: number; data: AmfiScheme[] } | null = null;

export async function fetchAmfiSchemes(): Promise<AmfiScheme[]> {
  if (cache && Date.now() - cache.at < 6 * 3_600_000) return cache.data;
  const res = await fetchWithRetry(URL, { timeoutMs: 20_000, redirect: "follow" });
  if (!res.ok) throw new Error(`AMFI NAVAll.txt HTTP ${res.status}`);
  const data = parseNavAll(await res.text());
  if (data.length < 1000) throw new Error("AMFI NAVAll.txt looked truncated");
  cache = { at: Date.now(), data };
  return data;
}

export function isDirectGrowth(s: AmfiScheme): boolean {
  return /direct/i.test(s.plan || s.name) && /growth/i.test(s.option || s.name) && !/idcw|dividend|bonus/i.test(s.option);
}
