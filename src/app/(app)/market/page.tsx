import { ExternalLink } from "lucide-react";
import { getPortfolioAnalytics, getRecentNews } from "@/lib/analytics";
import { isDbConfigured } from "@/lib/supabase";
import { formatDate } from "@/lib/dates";
import { fmtNum } from "@/lib/format";
import { TAG_INFO, type NewsTag } from "@/lib/sources/news";
import { Card, Delta, EmptyState, ErrorState, Eyebrow, PageHeader, SourceNote, Tip } from "@/components/ui";
import { ComparisonChart } from "@/components/charts";
import { RefreshButton } from "@/components/Actions";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

function trendWord(w: number | null | undefined) {
  if (w == null) return "No data";
  if (w > 0.02) return "Strong week";
  if (w > 0.005) return "Up week";
  if (w > -0.005) return "Flat week";
  if (w > -0.02) return "Down week";
  return "Sharp fall";
}

export default async function MarketPage() {
  if (!isDbConfigured()) return <NotConfigured />;
  let pa, news;
  try {
    [pa, news] = await Promise.all([getPortfolioAnalytics(), getRecentNews(24)]);
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : String(e)} />;
  }
  const colors = ["#0b0c0b", "#175a43", "#a6d10f"];
  const tagCounts = new Map<NewsTag, number>();
  news.forEach((n) => (n.tags as NewsTag[]).forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)));

  // Which of Meera's funds each tag may touch
  const fundTouch = (t: NewsTag) =>
    pa.funds.filter((f) => {
      const r = (f.fund.role_label ?? "").toLowerCase();
      if (t === "rates" || t === "inflation") return f.isDebt || /large/.test(r);
      if (t === "global" || t === "currency") return /international/.test(r);
      if (t === "largecap") return /large/.test(r);
      if (t === "midsmall") return /mid|small/.test(r);
      return !f.isDebt && !/international/.test(r);
    }).map((f) => f.fund.role_label);

  return (
    <>
      <PageHeader
        eyebrow="Market intelligence"
        title="What the market did"
        sub="India's three headline indices — big, mid-sized and small companies — plus the week's macro news and which of your funds it might touch."
        action={<RefreshButton label="Refresh market" />}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {pa.market.map((m, i) => (
          <Card key={m.key} dark={i === 0} className={i === 0 ? "rings" : ""}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-lg font-extrabold">{m.label}</p>
                <p className={i === 0 ? "text-xs text-white/50" : "text-xs text-muted"}>{m.plain}</p>
              </div>
              <span className={i === 0 ? "rounded-full bg-lime px-2.5 py-1 text-[11px] font-bold text-ink" : "rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold"}>{trendWord(m.returns["1W"]?.value)}</span>
            </div>
            <p className="display num mt-5 text-4xl font-extrabold">{fmtNum(m.latest?.value)}</p>
            <p className={i === 0 ? "text-xs text-white/50" : "text-xs text-muted"}>close on {formatDate(m.latest?.date)}</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(["1W", "1M", "YTD"] as const).map((p) => (
                <div key={p} className={i === 0 ? "rounded-2xl bg-white/[0.06] p-2.5" : "rounded-2xl bg-paper p-2.5"}>
                  <p className={i === 0 ? "text-[10px] font-bold uppercase text-white/50" : "text-[10px] font-bold uppercase text-muted"}>{p === "1W" ? "Week" : p === "1M" ? "Month" : "YTD"}</p>
                  <Delta value={m.returns[p]?.value} className={i === 0 && (m.returns[p]?.value ?? 0) >= 0 ? "!text-lime" : i === 0 ? "!text-[#ff8a80]" : ""} />
                </div>
              ))}
            </div>
            <p className={i === 0 ? "mt-3 text-[11px] text-white/40" : "mt-3 text-[11px] text-muted"}>{m.source}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <Eyebrow>Market trend — the three indices side by side</Eyebrow>
        <p className="mb-4 mt-1 text-sm text-muted">Smaller companies usually swing harder in both directions. When the small-cap line moves much more than the Nifty 50, expect your mid- and small-cap funds to do the same.</p>
        <ComparisonChart series={pa.market.map((m, i) => ({ key: m.key, label: m.label, color: colors[i], data: m.series }))} defaultRange="3M" />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="flex items-center justify-between">
            <Eyebrow>Macro news · last 7 days</Eyebrow>
            <span className="text-[11px] text-muted">{news[0] ? `via ${news[0].provider === "gnews" ? "GNews API" : "Google News RSS"}` : ""}</span>
          </div>
          {news.length === 0 ? (
            <div className="mt-4"><EmptyState title="No news yet" body="Refresh to pull this week's market headlines." /></div>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {news.map((n) => (
                <li key={n.id} className="py-3">
                  <a href={n.url} target="_blank" rel="noopener noreferrer" className="group flex items-start justify-between gap-3">
                    <span className="text-[15px] font-semibold leading-snug group-hover:underline">{n.title}</span>
                    <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-muted" />
                  </a>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                    <span>{n.source_name ?? "News"} · {n.published_at ? formatDate(n.published_at.slice(0, 10), { year: undefined }) : ""}</span>
                    {(n.tags as NewsTag[]).map((t) => (
                      <span key={t} className="rounded-full bg-paper px-2 py-0.5 font-bold text-ink" title={TAG_INFO[t]?.affects}>{TAG_INFO[t]?.label}</span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:sticky lg:top-8 lg:self-start">
          <Eyebrow>How this week&apos;s themes may affect your funds</Eyebrow>
          <p className="mt-1 text-xs text-muted">Headlines are tagged by keyword. This shows what <i>could</i> be related — not proof of cause.</p>
          <ul className="mt-4 space-y-3">
            {[...tagCounts.entries()].sort((a, b) => b[1] - a[1]).map(([t, c]) => (
              <li key={t} className="rounded-2xl border border-line p-3.5">
                <div className="flex items-center justify-between">
                  <p className="font-extrabold">{TAG_INFO[t].label}</p>
                  <span className="num rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-lime">{c} stories</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted">{TAG_INFO[t].affects}</p>
                {fundTouch(t).length > 0 && <p className="mt-2 text-xs font-semibold">Your funds: {[...new Set(fundTouch(t))].join(", ")}</p>}
              </li>
            ))}
            {tagCounts.size === 0 && <li className="text-sm text-muted">No tagged themes yet.</li>}
          </ul>
          <SourceNote className="mt-4"><Tip term="Index fund">Why index funds matter here</Tip> — your large-cap index fund should move almost exactly with the Nifty 50.</SourceNote>
        </Card>
      </div>
    </>
  );
}
