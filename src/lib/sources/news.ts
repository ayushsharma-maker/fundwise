// Macro news. Primary: GNews API (needs GNEWS_API_KEY, free tier works in
// production). Fallback: Google News RSS search (no key). Articles are tagged
// deterministically with the fund categories they may be relevant to.
import { fetchWithRetry } from "./http";

export type NewsItem = {
  title: string;
  url: string;
  sourceName: string | null;
  publishedAt: string | null; // ISO timestamp
  provider: "gnews" | "google_news_rss";
  tags: NewsTag[];
};

export type NewsTag = "rates" | "inflation" | "global" | "currency" | "largecap" | "midsmall" | "flows" | "policy";

export const TAG_INFO: Record<NewsTag, { label: string; affects: string }> = {
  rates: { label: "Interest rates", affects: "Debt funds (bond prices move opposite to rates) and rate-sensitive stocks" },
  inflation: { label: "Inflation", affects: "Debt funds via rate expectations; equity valuations" },
  global: { label: "Global markets", affects: "International funds directly; Indian equities via sentiment" },
  currency: { label: "Rupee / dollar", affects: "International funds (a weaker rupee lifts their ₹ value)" },
  largecap: { label: "Large companies", affects: "Large-cap / Nifty 50 index funds" },
  midsmall: { label: "Mid & small caps", affects: "Mid-cap and small-cap funds (usually more volatile)" },
  flows: { label: "Investor flows", affects: "Broad Indian equity (FII/DII buying or selling)" },
  policy: { label: "Government policy", affects: "Broad market; specific sectors" },
};

const RULES: [NewsTag, RegExp][] = [
  ["rates", /\b(rbi|repo|rate cut|rate hike|monetary policy|mpc|bond yield|g-sec|yields?|fed(eral reserve)?|fomc|interest rate)/i],
  ["inflation", /\b(inflation|cpi|wpi|price rise)/i],
  ["global", /\b(wall street|s&p 500|nasdaq|dow|us market|global market|china|tariff|recession|us economy|treasury)/i],
  ["currency", /\b(rupee|dollar|forex|usd\/inr|currency)/i],
  ["largecap", /\b(nifty 50|nifty50|sensex|blue[- ]chip|large[- ]cap|reliance|hdfc bank|infosys|tcs)\b/i],
  ["midsmall", /\b(mid[- ]?cap|small[- ]?cap|smallcap|midcap)/i],
  ["flows", /\b(fii|fpi|dii|foreign investors?|foreign portfolio|outflow|inflow|sip inflow)/i],
  ["policy", /\b(budget|gst|sebi|government|fiscal|tax)/i],
];

export function tagHeadline(text: string): NewsTag[] {
  return RULES.filter(([, re]) => re.test(text)).map(([t]) => t);
}

const QUERY = '(RBI OR inflation OR Sensex OR Nifty OR FII OR "rupee" OR "Federal Reserve" OR midcap OR smallcap) India market';

async function fromGNews(key: string): Promise<NewsItem[]> {
  const from = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 19) + "Z";
  const url = `https://gnews.io/api/v4/search?q=${encodeURIComponent('RBI OR inflation OR Nifty OR Sensex OR FII OR rupee')}&lang=en&country=in&max=25&from=${from}&sortby=publishedAt&apikey=${encodeURIComponent(key)}`;
  const res = await fetchWithRetry(url, { timeoutMs: 10_000, retries: 1 });
  if (!res.ok) throw new Error(`GNews HTTP ${res.status}`);
  const json = (await res.json()) as { articles?: { title: string; url: string; publishedAt: string; source?: { name?: string } }[] };
  return (json.articles ?? []).map((a) => ({
    title: a.title,
    url: a.url,
    sourceName: a.source?.name ?? null,
    publishedAt: a.publishedAt ?? null,
    provider: "gnews" as const,
    tags: tagHeadline(a.title),
  }));
}

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export function parseGoogleRss(xml: string): NewsItem[] {
  const items: NewsItem[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const block = m[1];
    const get = (tag: string) => {
      const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(block);
      return r ? decode(r[1]) : null;
    };
    let title = get("title") ?? "";
    const source = get("source");
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    const url = get("link");
    const pub = get("pubDate");
    if (!title || !url) continue;
    items.push({
      title,
      url,
      sourceName: source,
      publishedAt: pub ? new Date(pub).toISOString() : null,
      provider: "google_news_rss",
      tags: tagHeadline(title),
    });
  }
  return items;
}

async function fromGoogleRss(): Promise<NewsItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(QUERY + " when:7d")}&hl=en-IN&gl=IN&ceid=IN:en`;
  const res = await fetchWithRetry(url, { timeoutMs: 10_000, retries: 1 });
  if (!res.ok) throw new Error(`Google News RSS HTTP ${res.status}`);
  return parseGoogleRss(await res.text()).slice(0, 30);
}

export async function fetchMacroNews(): Promise<{ items: NewsItem[]; provider: string; error?: string }> {
  const key = process.env.GNEWS_API_KEY;
  let error: string | undefined;
  if (key) {
    try {
      const items = await fromGNews(key);
      if (items.length) return { items, provider: "gnews" };
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  const items = await fromGoogleRss();
  return { items, provider: "google_news_rss", error };
}
