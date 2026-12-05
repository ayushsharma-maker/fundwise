import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getPortfolioAnalytics } from "@/lib/analytics";
import { isDbConfigured } from "@/lib/supabase";
import { formatDate } from "@/lib/dates";
import { fmtINR, fmtNav } from "@/lib/format";
import { Card, Delta, EmptyState, ErrorState, Eyebrow, PageHeader, SignalBadge, SourceNote, Tip } from "@/components/ui";
import { Sparkline } from "@/components/charts";
import { AddFundForm } from "@/components/AddFundForm";
import { RefreshButton, RemoveFundButton } from "@/components/Actions";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

export default async function FundsPage() {
  if (!isDbConfigured()) return <NotConfigured />;
  let pa;
  try {
    pa = await getPortfolioAnalytics();
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : String(e)} />;
  }
  return (
    <>
      <PageHeader
        eyebrow={`My funds · ${pa.funds.length} tracked`}
        title="My funds"
        sub="Every fund you hold, with its latest NAV and how it's doing. Add or remove funds with just a scheme code — no code changes needed."
        action={<RefreshButton />}
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="space-y-3">
          {pa.funds.length === 0 && <EmptyState title="No funds yet" body="Use the form to add your first fund by its AMFI scheme code." />}
          {pa.funds.map((f) => (
            <Card key={f.fund.scheme_code} as="article" className="!p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-lime">{f.fund.role_label ?? "Fund"}</span>
                    <SignalBadge signal={f.signal} />
                  </div>
                  <Link href={`/funds/${f.fund.scheme_code}`} className="group mt-2 flex items-start gap-1 text-lg font-extrabold leading-snug hover:underline">
                    {f.fund.scheme_name}<ArrowUpRight className="mt-1 h-4 w-4 shrink-0 opacity-0 transition group-hover:opacity-100" />
                  </Link>
                  <p className="mt-0.5 text-xs text-muted"><Tip term="Scheme code">Scheme code</Tip> <span className="num font-bold">{f.fund.scheme_code}</span> · {f.fund.fund_house ?? "—"} · {f.fund.amfi_category ?? "Category pending"}</p>
                </div>
                <RemoveFundButton code={f.fund.scheme_code} name={f.fund.scheme_name} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-6">
                <div className="col-span-2">
                  <Eyebrow><Tip term="NAV">Latest NAV</Tip></Eyebrow>
                  <p className="num mt-1 text-xl font-extrabold">{fmtNav(f.latestNav?.value)}</p>
                  <p className="text-[11px] text-muted">{f.latestNav ? `as of ${formatDate(f.latestNav.date)}` : "Not fetched yet"}{f.value != null && <> · holding {fmtINR(f.value)}</>}</p>
                </div>
                {(["1W", "1M", "YTD"] as const).map((p) => (
                  <div key={p}>
                    <Eyebrow><Tip term={p}>{p === "1W" ? "Week" : p === "1M" ? "Month" : "YTD"}</Tip></Eyebrow>
                    <div className="mt-1"><Delta value={f.returns[p]?.value} /></div>
                    <p className="text-[11px] text-muted">vs <Delta value={f.yardstick === "category" ? f.vsCategory[p] : f.vsBenchmark[p]} pp size="sm" /></p>
                  </div>
                ))}
                <div className="flex items-end justify-end"><Sparkline data={f.navSeries.slice(-90)} up={(f.returns["1M"]?.value ?? 0) >= 0} /></div>
              </div>
              <p className="mt-3 text-[11px] text-muted">
                Yardstick: {f.yardstick === "benchmark" ? f.benchmark?.name : f.yardstick === "category" ? `Category average (${f.peerGroup?.label}, ${f.categoryReturns["1M"].count} funds)` : "not available yet"}
                {f.benchmark?.provider === "none" && " · official benchmark is a licensed CRISIL index with no free data"}
              </p>
            </Card>
          ))}
          <SourceNote>NAV source: AMFI via MFAPI.in. “vs” shows the gap to the yardstick in percentage points.</SourceNote>
        </div>

        <div className="xl:sticky xl:top-8 xl:self-start">
          <Card>
            <Eyebrow>Fund management</Eyebrow>
            <p className="display mt-2 text-3xl font-bold">Add a fund</p>
            <p className="mb-5 mt-2 text-sm text-muted">Enter the AMFI scheme code. We&apos;ll validate it, then automatically fetch its NAV history, pick its benchmark and build its category average.</p>
            <AddFundForm />
          </Card>
        </div>
      </div>
    </>
  );
}
