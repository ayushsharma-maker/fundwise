import Link from "next/link";
import { getPortfolioAnalytics } from "@/lib/analytics";
import { getBenchmarks } from "@/lib/pipeline";
import { isDbConfigured } from "@/lib/supabase";
import { explainGap } from "@/lib/explain";
import { Card, Delta, ErrorState, Eyebrow, PageHeader, SignalBadge, SourceNote, Tip, cx } from "@/components/ui";
import { ComparisonChart } from "@/components/charts";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

function Bar({ value, max, color }: { value: number | null | undefined; max: number; color: string }) {
  if (value == null) return <div className="h-2.5 rounded-full bg-line" />;
  const w = Math.min(100, (Math.abs(value) / max) * 100);
  return (
    <div className="relative h-2.5 rounded-full bg-paper">
      <div className={cx("absolute top-0 h-full rounded-full", value < 0 ? "right-1/2" : "left-1/2")} style={{ width: `${w / 2}%`, background: color }} />
      <div className="absolute left-1/2 top-[-3px] h-[16px] w-px bg-ink/30" />
    </div>
  );
}

export default async function BenchmarksPage() {
  if (!isDbConfigured()) return <NotConfigured />;
  let pa, benchmarks;
  try {
    [pa, benchmarks] = await Promise.all([getPortfolioAnalytics(), getBenchmarks()]);
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : String(e)} />;
  }
  return (
    <>
      <PageHeader
        eyebrow="Benchmark analytics"
        title={<>Beating the <span className="bg-lime px-2">yardstick?</span></>}
        sub="Each fund is compared with the index it officially measures itself against, and with the average of similar funds. A positive gap means your fund did better."
      />

      <div className="space-y-4">
        {pa.funds.map((f) => {
          const short = f.fund.scheme_name.split(" - ")[0];
          const vals = (["1W", "1M", "YTD"] as const).flatMap((p) => [f.returns[p]?.value, f.benchmarkReturns[p]?.value, f.categoryReturns[p].value]).filter((v): v is number => v != null);
          const max = Math.max(0.01, ...vals.map(Math.abs));
          const yardName = f.yardstick === "benchmark" ? f.benchmark!.name : "the category average";
          const yard = f.yardstick === "benchmark" ? f.benchmarkReturns["1M"]?.value : f.categoryReturns["1M"].value;
          return (
            <Card key={f.fund.scheme_code} as="article">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-lime">{f.fund.role_label}</span>
                  <Link href={`/funds/${f.fund.scheme_code}`} className="mt-2 block text-xl font-extrabold hover:underline">{short}</Link>
                  <p className="text-xs text-muted">Benchmark: <b>{f.benchmark?.name ?? "—"}</b> · Category: <b>{f.peerGroup?.label ?? "—"}</b> ({f.categoryReturns["1M"].count} peers)</p>
                </div>
                <SignalBadge signal={f.signal} />
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
                <div>
                  <div className="space-y-4">
                    {(["1W", "1M", "YTD"] as const).map((p) => (
                      <div key={p}>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
                          <Tip term={p}>{p === "1W" ? "Week" : p === "1M" ? "Month" : "Year to date"}</Tip>
                          <span className="normal-case tracking-normal">
                            vs bench <Delta value={f.vsBenchmark[p]} pp size="sm" /> · vs cat <Delta value={f.vsCategory[p]} pp size="sm" />
                          </span>
                        </div>
                        <div className="grid grid-cols-[88px_1fr_72px] items-center gap-2 text-xs">
                          <span className="font-semibold">Your fund</span><Bar value={f.returns[p]?.value} max={max} color="#0b0c0b" /><span className="text-right"><Delta value={f.returns[p]?.value} size="sm" /></span>
                          <span className="font-semibold text-muted">Benchmark</span><Bar value={f.benchmarkReturns[p]?.value} max={max} color="#a6d10f" /><span className="text-right"><Delta value={f.benchmarkReturns[p]?.value} size="sm" /></span>
                          <span className="font-semibold text-muted">Category</span><Bar value={f.categoryReturns[p].value} max={max} color="#175a43" /><span className="text-right"><Delta value={f.categoryReturns[p].value} size="sm" /></span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-5 rounded-2xl bg-paper px-4 py-3 text-sm leading-relaxed">{explainGap(short, f.returns["1M"]?.value, yardName, yard, "over the last month")}</p>
                  {f.benchmark?.provider === "none" && (
                    <p className="mt-2 text-xs text-muted">{f.benchmark.note}</p>
                  )}
                </div>
                <ComparisonChart
                  height={230}
                  defaultRange="6M"
                  series={[
                    { key: "fund", label: "Fund", color: "#0b0c0b", data: f.navSeries },
                    ...(f.benchmarkSeries.length ? [{ key: "bench", label: f.benchmark!.name, color: "#a6d10f", data: f.benchmarkSeries }] : []),
                    ...(f.categorySeries.length ? [{ key: "cat", label: "Category avg", color: "#175a43", data: f.categorySeries, dashed: true }] : []),
                  ]}
                />
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <Eyebrow>Source-mapping layer</Eyebrow>
        <p className="mt-1 text-sm text-muted">Where every benchmark number comes from. Official fund benchmarks are total-return indices (TRI); free feeds publish price indices, which exclude dividends (~1–1.5% a year for Indian equity).</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-line text-left text-[11px] font-bold uppercase tracking-wider text-muted"><th className="py-2 pr-3">Benchmark</th><th className="py-2 pr-3">Source</th><th className="py-2">Notes</th></tr></thead>
            <tbody>
              {benchmarks.map((b) => (
                <tr key={b.key} className="border-b border-line last:border-0 align-top">
                  <td className="py-2.5 pr-3 font-bold">{b.name}{b.is_proxy && <span className="ml-2 rounded-full bg-amber/15 px-2 py-0.5 text-[10px] font-bold text-amber">PROXY</span>}</td>
                  <td className="num py-2.5 pr-3 text-xs">{b.provider === "none" ? "Not available" : `Yahoo Finance ${b.symbol}${b.fx_symbol ? ` × ${b.fx_symbol}` : ""}`}</td>
                  <td className="py-2.5 text-xs text-muted">{b.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote className="mt-3">Category averages: equal-weighted mean return of up to 12 Direct-Growth schemes in the same AMFI category (from AMFI&apos;s NAVAll.txt), longest-running first, excluding your own fund; index funds are compared with funds tracking the same index.</SourceNote>
      </Card>
    </>
  );
}
