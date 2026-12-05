import Link from "next/link";
import { ArrowRight, ArrowUpRight, Trophy, TrendingDown } from "lucide-react";
import { getPortfolioAnalytics } from "@/lib/analytics";
import { listReports } from "@/lib/reports";
import { isDbConfigured } from "@/lib/supabase";
import { formatDate } from "@/lib/dates";
import { fmtINR, fmtNav, fmtPct, timeAgo } from "@/lib/format";
import { Card, Delta, EmptyState, ErrorState, Eyebrow, PageHeader, SignalBadge, SourceNote, Tip, cx } from "@/components/ui";
import { PortfolioChart, Sparkline } from "@/components/charts";
import { GenerateReportButton, RefreshButton } from "@/components/Actions";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

function greeting() {
  const h = new Date(Date.now() + 5.5 * 3_600_000).getUTCHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Dashboard() {
  if (!isDbConfigured()) return <NotConfigured />;
  let pa, reports;
  try {
    [pa, reports] = await Promise.all([getPortfolioAnalytics(), listReports()]);
  } catch (e) {
    return <ErrorState title="Couldn't load your portfolio" message={e instanceof Error ? e.message : String(e)} />;
  }
  const latestReport = reports[0];

  if (!pa.funds.length) {
    return (
      <>
        <PageHeader eyebrow="Overview" title={`${greeting()}, Meera`} />
        <EmptyState title="No funds yet" body="Add your mutual funds by scheme code and FUNDWISE will start tracking them right away." href="/funds" cta="Add a fund" />
      </>
    );
  }
  const noData = pa.funds.every((f) => !f.latestNav);

  return (
    <>
      <PageHeader
        eyebrow={`Overview · NAVs as of ${formatDate(pa.asOf)}`}
        title={<>{greeting()},<br className="sm:hidden" /> Meera</>}
        sub={<>Data refreshed {timeAgo(pa.lastRefresh.at)}. Every figure comes from AMFI NAVs and index data — no estimates.</>}
        action={<><RefreshButton /><GenerateReportButton label="New weekly report" /></>}
      />

      {noData && (
        <div className="mb-6"><ErrorState title="No NAV data yet" message="Press “Refresh data” to fetch live NAVs, benchmark indices and news for the first time." /></div>
      )}

      {!pa.hasHoldings && (
        <Link href="/onboarding" className="mb-6 flex items-center justify-between gap-4 rounded-[var(--radius-card)] border border-forest/20 bg-mint px-5 py-4 text-forest hover:border-forest">
          <span className="text-sm font-semibold">Add how many units you hold to see your portfolio value in ₹. Until then returns are shown as an equal-weighted average.</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* PORTFOLIO HERO */}
        <Card dark className="rings lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Eyebrow className="text-white/50">{pa.hasHoldings ? "Portfolio value" : "Portfolio return (equal-weighted)"}</Eyebrow>
              <p className="display num mt-2 text-5xl font-extrabold sm:text-6xl">
                {pa.hasHoldings ? fmtINR(pa.totalValue) : fmtPct(pa.portfolioReturns.YTD)}
              </p>
              <p className="mt-1 text-sm text-white/50">
                {pa.hasHoldings
                  ? pa.totalInvested != null ? <>Invested {fmtINR(pa.totalInvested)} · gain {fmtINR((pa.totalValue ?? 0) - pa.totalInvested)}</> : "Units × latest NAV"
                  : "Year to date, averaged across your funds"}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {(["1W", "1M", "YTD"] as const).map((p) => (
                <div key={p} className="rounded-2xl bg-white/[0.06] px-3 py-2.5 sm:px-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/50"><Tip term={p} className="[&_button]:text-white/40">{p === "1W" ? "Week" : p === "1M" ? "Month" : "YTD"}</Tip></p>
                  <p className={cx("num mt-0.5 text-lg font-extrabold", (pa.portfolioReturns[p] ?? 0) >= 0 ? "text-lime" : "text-[#ff8a80]")}>{fmtPct(pa.portfolioReturns[p])}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6">
            <PortfolioChart data={pa.portfolioSeries} />
          </div>
          <p className="mt-2 text-[11px] text-white/40">
            Last 6 months, {pa.portfolioMethod === "value_weighted" ? "weighted by your current units" : "equal-weighted"} · assumes no new SIP money during the window.
          </p>
        </Card>

        {/* VERDICT */}
        <Card className="flex flex-col bg-lime !border-lime">
          <Eyebrow className="text-ink/60">This week&apos;s verdict</Eyebrow>
          <p className="display mt-3 text-4xl font-extrabold">{latestReport?.overall_verdict ?? pa.verdict}</p>
          <p className="mt-3 text-sm font-medium leading-relaxed text-ink/75">{latestReport?.overall_reason ?? pa.health.detail}</p>
          <div className="mt-auto pt-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink/60">Portfolio health</p>
                <p className="display num text-4xl font-extrabold">{pa.health.score}<span className="text-lg text-ink/50">/100</span></p>
              </div>
              <span className="rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-lime">{pa.health.label}</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/15"><div className="h-full rounded-full bg-ink" style={{ width: `${pa.health.score}%` }} /></div>
            <Link href={latestReport ? `/reports/${latestReport.week_ending}` : "/reports"} className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold">
              {latestReport ? `Read report · week ending ${formatDate(latestReport.week_ending, { year: undefined })}` : "Go to weekly reports"} <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </Card>

        {/* BEST / WEAKEST */}
        {[{ f: pa.best, label: "Best this month", Icon: Trophy }, { f: pa.weakest, label: "Weakest this month", Icon: TrendingDown }].map(({ f, label, Icon }) => (
          <Card key={label}>
            <div className="flex items-center justify-between">
              <Eyebrow>{label}</Eyebrow>
              <Icon className="h-4 w-4 text-muted" />
            </div>
            {f ? (
              <Link href={`/funds/${f.fund.scheme_code}`} className="group mt-3 block">
                <p className="line-clamp-2 text-lg font-extrabold leading-snug group-hover:underline">{f.fund.scheme_name.split(" - ")[0]}</p>
                <p className="text-xs text-muted">{f.fund.role_label}</p>
                <div className="mt-4 flex items-end justify-between">
                  <Delta value={f.returns["1M"]?.value} size="lg" />
                  <span className="text-right text-xs text-muted">
                    vs {f.yardstick === "benchmark" ? f.benchmark?.name : "category"}<br />
                    <Delta value={f.yardstick === "benchmark" ? f.vsBenchmark["1M"] : f.vsCategory["1M"]} pp size="sm" />
                  </span>
                </div>
              </Link>
            ) : <p className="mt-3 text-sm text-muted">Not enough data.</p>}
          </Card>
        ))}

        {/* MARKET MINI */}
        <Card>
          <div className="flex items-center justify-between">
            <Eyebrow>Market this week</Eyebrow>
            <Link href="/market" className="text-xs font-bold hover:underline">Details</Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {pa.market.map((m) => (
              <li key={m.key} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-bold">{m.label}</p>
                  <p className="num text-xs text-muted">{m.latest ? m.latest.value.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "—"}</p>
                </div>
                <Delta value={m.returns["1W"]?.value} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* FUNDS TABLE */}
      <Card className="mt-4 !p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 sm:px-6">
          <div>
            <Eyebrow>Your funds</Eyebrow>
            <p className="mt-1 text-sm text-muted">Returns vs each fund&apos;s yardstick (benchmark, or category average where no public benchmark exists).</p>
          </div>
          <Link href="/funds" className="hidden text-sm font-bold hover:underline sm:block">Manage</Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-y border-line bg-paper/60 text-left text-[11px] font-bold uppercase tracking-wider text-muted">
                <th className="px-5 py-3 sm:px-6">Fund</th>
                <th className="px-3 py-3 text-right"><Tip term="NAV" /></th>
                <th className="px-3 py-3 text-right"><Tip term="1W">Week</Tip></th>
                <th className="px-3 py-3 text-right"><Tip term="1M">Month</Tip></th>
                <th className="px-3 py-3 text-right"><Tip term="YTD" /></th>
                <th className="px-3 py-3 text-right"><Tip term="pts">vs yardstick (1M)</Tip></th>
                <th className="px-3 py-3">Status</th>
                <th className="px-5 py-3 sm:px-6" />
              </tr>
            </thead>
            <tbody>
              {pa.funds.map((f) => {
                const ex = f.yardstick === "benchmark" ? f.vsBenchmark["1M"] : f.vsCategory["1M"];
                const spark = f.navSeries.slice(-60);
                return (
                  <tr key={f.fund.scheme_code} className="border-b border-line last:border-0 hover:bg-paper/50">
                    <td className="px-5 py-3.5 sm:px-6">
                      <Link href={`/funds/${f.fund.scheme_code}`} className="font-bold hover:underline">{f.fund.scheme_name.split(" - ")[0]}</Link>
                      <p className="text-xs text-muted">{f.fund.role_label} · #{f.fund.scheme_code}</p>
                    </td>
                    <td className="num px-3 py-3.5 text-right font-semibold">{fmtNav(f.latestNav?.value)}<p className="text-[11px] font-normal text-muted">{formatDate(f.latestNav?.date, { year: undefined })}</p></td>
                    <td className="px-3 py-3.5 text-right"><Delta value={f.returns["1W"]?.value} /></td>
                    <td className="px-3 py-3.5 text-right"><Delta value={f.returns["1M"]?.value} /></td>
                    <td className="px-3 py-3.5 text-right"><Delta value={f.returns.YTD?.value} /></td>
                    <td className="px-3 py-3.5 text-right"><Delta value={ex} pp /><p className="text-[11px] text-muted">{f.yardstick === "benchmark" ? f.benchmark?.name : f.yardstick === "category" ? "Category avg" : "—"}</p></td>
                    <td className="px-3 py-3.5"><SignalBadge signal={f.signal} /></td>
                    <td className="px-5 py-3.5 sm:px-6"><Sparkline data={spark} up={(spark.at(-1)?.value ?? 0) >= (spark[0]?.value ?? 0)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <SourceNote className="mt-3">
        Sources: NAVs — AMFI via MFAPI.in; indices — Yahoo Finance (price indices; official benchmarks are total-return indices, which run ~1–1.5%/yr higher); category averages — AMFI category peers. “—” means not enough history for that window.
      </SourceNote>
    </>
  );
}
