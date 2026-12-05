// Yahoo Finance chart API — daily closes for NSE indices, US indices and FX.
import { toISODate } from "../dates";
import type { Point } from "../returns";
import { fetchWithRetry } from "./http";

export async function fetchYahooDaily(symbol: string, range = "2y"): Promise<Point[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
  const res = await fetchWithRetry(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; FundwiseBot/1.0)" },
    timeoutMs: 15_000,
  });
  if (!res.ok) throw new Error(`Yahoo ${symbol}: HTTP ${res.status}`);
  const json = (await res.json()) as {
    chart?: {
      result?: { meta?: { gmtoffset?: number }; timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[];
      error?: { description?: string } | null;
    };
  };
  const r = json.chart?.result?.[0];
  if (!r?.timestamp?.length) throw new Error(`Yahoo ${symbol}: ${json.chart?.error?.description ?? "no data"}`);
  const offset = (r.meta?.gmtoffset ?? 0) * 1000;
  const closes = r.indicators?.quote?.[0]?.close ?? [];
  const map = new Map<string, number>();
  r.timestamp.forEach((ts, i) => {
    const c = closes[i];
    if (c == null || !Number.isFinite(c) || c <= 0) return;
    map.set(toISODate(new Date(ts * 1000 + offset)), c); // exchange-local date
  });
  return [...map.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Latest quote only (used for ^CNXSC, which has no published history). */
export async function fetchYahooQuote(symbol: string): Promise<number | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`;
  const res = await fetchWithRetry(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; FundwiseBot/1.0)" }, timeoutMs: 10_000, retries: 1 });
  if (!res.ok) return null;
  const json = (await res.json()) as { chart?: { result?: { meta?: { regularMarketPrice?: number } }[] } };
  const p = json.chart?.result?.[0]?.meta?.regularMarketPrice;
  return typeof p === "number" && p > 0 ? p : null;
}
