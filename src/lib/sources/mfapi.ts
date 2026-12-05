// MFAPI.in — free public mirror of AMFI NAV history. https://www.mfapi.in/
import { fromDDMMYYYY } from "../dates";
import type { Point } from "../returns";
import { fetchWithRetry } from "./http";

const BASE = "https://api.mfapi.in/mf";

export type SchemeMeta = {
  schemeCode: number;
  schemeName: string;
  fundHouse: string | null;
  schemeType: string | null;
  schemeCategory: string | null;
};

export type SchemeHistory = { meta: SchemeMeta; series: Point[] };

export async function fetchSchemeHistory(code: number): Promise<SchemeHistory | null> {
  const res = await fetchWithRetry(`${BASE}/${code}`);
  if (!res.ok) return null;
  const json = (await res.json()) as {
    meta?: { scheme_code?: number; scheme_name?: string; fund_house?: string; scheme_type?: string; scheme_category?: string };
    data?: { date: string; nav: string }[];
    status?: string;
  };
  if (!json.meta?.scheme_name || !Array.isArray(json.data) || json.data.length === 0) return null;
  const series: Point[] = json.data
    .map((d) => ({ date: fromDDMMYYYY(d.date), value: Number(d.nav) }))
    .filter((p) => Number.isFinite(p.value) && p.value > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // de-duplicate dates (keep last)
  const dedup: Point[] = [];
  for (const p of series) {
    if (dedup.length && dedup[dedup.length - 1].date === p.date) dedup[dedup.length - 1] = p;
    else dedup.push(p);
  }
  return {
    meta: {
      schemeCode: Number(json.meta.scheme_code ?? code),
      schemeName: json.meta.scheme_name.trim(),
      fundHouse: json.meta.fund_house ?? null,
      schemeType: json.meta.scheme_type ?? null,
      schemeCategory: json.meta.scheme_category ?? null,
    },
    series: dedup,
  };
}

export async function searchSchemes(q: string): Promise<{ schemeCode: number; schemeName: string }[]> {
  const res = await fetchWithRetry(`${BASE}/search?q=${encodeURIComponent(q)}`, { timeoutMs: 8000, retries: 1 });
  if (!res.ok) return [];
  const json = (await res.json()) as { schemeCode: number; schemeName: string }[];
  return Array.isArray(json) ? json.slice(0, 25) : [];
}
