import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPortfolioAnalytics } from "@/lib/analytics";
import { getBenchmarks } from "@/lib/pipeline";
import { isDbConfigured } from "@/lib/supabase";
import { formatDate } from "@/lib/dates";
import { fmtINR, fmtNav, fmtPct, SIGNAL_META } from "@/lib/format";
import { explainGap, marketOrFund } from "@/lib/explain";
import { Card, Delta, ErrorState, Eyebrow, SignalBadge, SourceNote, Tip } from "@/components/ui";
import { ComparisonChart } from "@/components/charts";
import { FundSettings } from "@/components/FundSettings";
import { NotConfigured } from "@/components/NotConfigured";
import { RemoveFundButton } from "@/components/Actions";

export const dynamic = "force-dynamic";

export default async function FundDetail({ params }: { params: Promise<{ code: string }> }) {
  if (!isDbConfigured()) return <NotConfigured />;
  const { code } = await params;
  let pa, benchmarks;
  try {
    [pa, benchmarks] = await Promise.all([getPortfolioAnalytics(), getBenchmarks()]);
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : String(e)} />;
  }
  const f = pa.funds.find((x) => String(x.fund.scheme_code) === code);
  if (!f) notFound();

  const short = f.fund.scheme_name.split(" - ")[0];
  const yardName = f.yardstick === "benchmark" ? f.benchmark!.name : "the category average";
  const yard = (p: "1W" | "1M" | "YTD") => (f.yardstick === "benchmark" ? f.benchmarkReturns[p]?.value : f.categoryReturns[p].value);
  const dayChange = f.latestNav && f.prevNav ? f.latestNav.value / f.prevNav.value - 1 : null;
  const mof = marketOrFund(f.returns["1W"]?.value, f.benchmarkReturns["1W"]?.value, f.categoryReturns["1W"].value);

  return (
    <>
      <Link href="/funds" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> My funds</Link>
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-lime">{f.fund.role_label}</span>
            <SignalBadge signal={f.signal} />
          </div>
          <h1 className="display mt-3 text-4xl font-bold sm:text-5xl">{short}</h1>
          <p className="mt-2 text-sm text-muted">{f.fund.scheme_name} · scheme code <span className="num font-bold">{f.fund.scheme_code}</span> · {f.fund.amfi_category}</p>
        </div>
        <RemoveFundButton code={f.fund.scheme_code} name={f.fund.scheme_name} />
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card dark className="rings">
          <Eyebrow className="text-white/50"><Tip term="NAV" className="[&_button]:text-white/40">Latest NAV</Tip></Eyebrow>
          <p className="display num mt-2 text-5xl font-extrabold">{fmtNav(f.latestNav?.value)}</p>
          <p className="mt-1 text-sm text-white/60">as of {formatDate(f.latestNav?.date)} · <span className={dayChange != null && dayChange < 0 ? "text-[#ff8a80]" : "text-lime"}>{fmtPct(dayChange)} vs previous NAV</span></p>
          {f.value != null && <p className="mt-4 rounded-2xl bg-white/[0.06] px-4 py-3 text-sm">Your holding: <b className="num">{fmtINR(f.value)}</b> ({Number(f.fund.units).toLocaleString("en-IN")} units)</p>}
          <p className="mt-4 text-sm text-white/70">{SIGNAL_META[f.signal].plain}.</p>
        </Card>

        <Card className="lg:col-span-2">
          <Eyebrow>In plain language</Eyebrow>
          <ul className="mt-3 space-y-3 text-[15px] leading-relaxed">
            <li>{explainGap("This fund", f.returns["1W"]?.value, yardName, yard("1W"), "this week")}</li>
            <li>{explainGap("Over the last month it", f.returns["1M"]?.value, yardName, yard("1M"), "")}</li>
            <li>{explainGap("Since 1 January it", f.returns.YTD?.value, yardName, yard("YTD"), "")}</li>
            {mof && <li className="rounded-2xl bg-paper px-4 py-3 font-semibold">{mof}</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <Eyebrow>Historical comparison</Eyebrow>
            <p className="mt-1 text-sm text-muted">Growth from the start of the selected period. Lines that end higher did better.</p>
          </div>
        </div>
        <ComparisonChart
          series={[
            { key: "fund", label: short, color: "#0b0c0b", data: f.navSeries },
            ...(f.benchmarkSeries.length ? [{ key: "bench", label: f.benchmark!.name, color: "#a6d10f", data: f.benchmarkSeries }] : []),
            ...(f.categorySeries.length ? [{ key: "cat", label: `Category avg (${f.peerGroup?.label})`, color: "#175a43", data: f.categorySeries, dashed: true }] : []),
          ]}
        />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 !p-0 overflow-hidden">
          <div className="px-5 pt-5 sm:px-6"><Eyebrow>Returns, calculated and traceable</Eyebrow></div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-line bg-paper/60 text-left text-[11px] font-bold uppercase tracking-wider text-muted">
                  <th className="px-5 py-3 sm:px-6">Window</th>
                  <th className="px-3 py-3 text-right">Fund</th>
                  <th className="px-3 py-3 text-right"><Tip term="Benchmark">{f.benchmark?.name ?? "Benchmark"}</Tip></th>
                  <th className="px-3 py-3 text-right"><Tip term="Category average">Category avg</Tip></th>
                  <th className="px-3 py-3 text-right">vs bench</th>
                  <th className="px-3 py-3 text-right">vs category</th>
                  <th className="px-5 py-3 sm:px-6">NAV dates used</th>
                </tr>
              </thead>
              <tbody>
                {(["1W", "1M", "YTD"] as const).map((p) => (
                  <tr key={p} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 font-bold sm:px-6"><Tip term={p}>{p === "1W" ? "Week" : p === "1M" ? "Month" : "Year to date"}</Tip></td>
                    <td className="px-3 py-3 text-right"><Delta value={f.returns[p]?.value} /></td>
                    <td className="px-3 py-3 text-right"><Delta value={f.benchmarkReturns[p]?.value} /></td>
                    <td className="px-3 py-3 text-right"><Delta value={f.categoryReturns[p].value} /></td>
                    <td className="px-3 py-3 text-right"><Delta value={f.vsBenchmark[p]} pp /></td>
                    <td className="px-3 py-3 text-right"><Delta value={f.vsCategory[p]} pp /></td>
                    <td className="num px-5 py-3 text-xs text-muted sm:px-6">{f.returns[p] ? `${f.returns[p]!.startDate} → ${f.returns[p]!.endDate}` : "insufficient history"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-1 px-5 pb-5 pt-3 sm:px-6">
            <SourceNote>Fund: AMFI NAV via MFAPI.in. Benchmark: {f.benchmark?.note ?? "none set"}.</SourceNote>
            <SourceNote>
              Category average: equal-weighted mean of {f.categoryReturns["1M"].count} Direct-Growth peers ({f.peerGroup?.label ?? "—"}), computed for the same NAV date
              {f.categoryReturns["1M"].asOf ? ` (${f.categoryReturns["1M"].asOf})` : ""}. Peer codes: {f.peerGroup?.member_codes.join(", ") || "—"}.
            </SourceNote>
            <SourceNote>Official benchmark stated by the fund: {f.fund.benchmark_stated ?? "—"}.</SourceNote>
          </div>
        </Card>

        <Card>
          <Eyebrow>Holdings &amp; benchmark</Eyebrow>
          <p className="mb-4 mt-1 text-sm text-muted">Units are optional and only used to show your ₹ value.</p>
          <FundSettings
            code={f.fund.scheme_code}
            units={f.fund.units != null ? Number(f.fund.units) : null}
            invested={f.fund.invested_amount != null ? Number(f.fund.invested_amount) : null}
            benchmarkKey={f.fund.benchmark_key}
            benchmarks={benchmarks.map((b) => ({ key: b.key, name: b.name, available: b.provider !== "none" }))}
          />
        </Card>
      </div>

      <Card className="mt-4">
        <Eyebrow>Recent NAV history</Eyebrow>
        <div className="mt-3 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-5">
          {f.navSeries.slice(-15).reverse().map((p, i, arr) => {
            const prev = arr[i + 1];
            return (
              <div key={p.date} className="flex items-center justify-between border-b border-line py-2 text-sm">
                <span className="text-muted">{formatDate(p.date, { year: undefined })}</span>
                <span className="num font-semibold">{p.value.toFixed(4)}{prev && <span className={p.value >= prev.value ? "ml-1 text-up" : "ml-1 text-down"}>{p.value >= prev.value ? "▴" : "▾"}</span>}</span>
              </div>
            );
          })}
        </div>
        <SourceNote className="mt-3">{f.navSeries.length} NAVs stored for this fund in the last ~14 months.</SourceNote>
      </Card>
    </>
  );
}
