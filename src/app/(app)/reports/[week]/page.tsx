import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getReport, listReports } from "@/lib/reports";
import { isDbConfigured } from "@/lib/supabase";
import { formatDate } from "@/lib/dates";
import { fmtNav } from "@/lib/format";
import { Card, Delta, Eyebrow, SignalBadge, SourceNote } from "@/components/ui";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

export default async function ReportDetail({ params }: { params: Promise<{ week: string }> }) {
  if (!isDbConfigured()) return <NotConfigured />;
  const { week } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) notFound();
  const [r, all] = await Promise.all([getReport(week), listReports()]);
  if (!r) notFound();
  const idx = all.findIndex((x) => x.week_ending === week);
  const prevReport = idx >= 0 ? all[idx + 1] : undefined;
  const prev = prevReport ? await getReport(prevReport.week_ending) : null;
  const summaries = [...r.report_fund_summaries].sort((a, b) => a.scheme_code - b.scheme_code);
  const payload = r.input_payload as { market?: { index: string; change_pct: { week: number | null } }[] };

  return (
    <article className="mx-auto max-w-4xl">
      <Link href="/reports" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> All reports</Link>

      <header className="rounded-[2.25rem] bg-ink p-7 text-white sm:p-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">Saturday report · week ending {formatDate(r.week_ending)}</p>
        <h1 className="display mt-4 text-5xl font-extrabold sm:text-6xl">Good morning, <span className="text-lime">Meera.</span></h1>
        <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-white/75">{r.market_summary}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {payload.market?.map((m) => (
            <span key={m.index} className="num rounded-full bg-white/[0.08] px-3 py-1.5 text-xs font-bold">
              {m.index} <span className={(m.change_pct.week ?? 0) >= 0 ? "text-lime" : "text-[#ff8a80]"}>{m.change_pct.week != null ? `${m.change_pct.week > 0 ? "+" : ""}${m.change_pct.week.toFixed(2)}%` : "—"}</span>
            </span>
          ))}
        </div>
      </header>

      <section className="mt-4 space-y-3">
        {summaries.map((s) => {
          const p = prev?.report_fund_summaries.find((x) => x.scheme_code === s.scheme_code);
          return (
            <Card key={s.scheme_code} as="article">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-lime">{s.role_label}</span>
                  <Link href={`/funds/${s.scheme_code}`} className="mt-2 block text-lg font-extrabold hover:underline">{s.scheme_name.split(" - ")[0]}</Link>
                </div>
                <SignalBadge signal={s.signal} />
              </div>
              <p className="mt-3 text-[16px] leading-relaxed">{s.summary}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs sm:grid-cols-5">
                <div><p className="text-muted">NAV ({formatDate(s.nav_date, { year: undefined })})</p><p className="num font-bold">{fmtNav(s.nav)}</p></div>
                <div><p className="text-muted">Fund · week</p><Delta value={s.fund_1w} size="sm" /></div>
                <div><p className="text-muted">{s.benchmark_name ?? "Benchmark"} · week</p><Delta value={s.bench_1w} size="sm" /></div>
                <div><p className="text-muted">Category · week</p><Delta value={s.cat_1w} size="sm" /></div>
                <div><p className="text-muted">Fund · month / YTD</p><span className="flex gap-2"><Delta value={s.fund_1m} size="sm" /><Delta value={s.fund_ytd} size="sm" /></span></div>
              </div>
              {p && (
                <p className="mt-3 text-[11px] text-muted">
                  Previous week ({formatDate(prevReport!.week_ending, { year: undefined })}): fund <Delta value={p.fund_1w} size="sm" /> · signal {p.signal?.replace("_", " ")}
                </p>
              )}
            </Card>
          );
        })}
      </section>

      <section className="mt-4 rounded-[2.25rem] bg-lime p-7 sm:p-10">
        <Eyebrow className="text-ink/60">Overall assessment</Eyebrow>
        <p className="display mt-3 text-4xl font-extrabold sm:text-5xl">{r.overall_verdict}</p>
        <p className="mt-4 max-w-2xl text-[16px] font-medium leading-relaxed text-ink/80">{r.overall_reason}</p>
        {r.rule_verdict && r.rule_verdict !== r.overall_verdict && (
          <p className="mt-3 text-xs text-ink/60">FUNDWISE&apos;s rule-based check suggested: {r.rule_verdict}.</p>
        )}
      </section>

      <Card className="mt-4">
        <Eyebrow>How this report was made</Eyebrow>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>All returns were calculated by FUNDWISE&apos;s code from AMFI NAVs (via MFAPI) and Yahoo Finance index data, using NAVs up to {formatDate(r.data_as_of)}.</li>
          <li>{r.model} received only those pre-calculated numbers plus this week&apos;s headlines, and was instructed not to invent figures and to describe links as correlation, not cause.</li>
          <li>Generated {new Date(r.generated_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST ({r.trigger === "cron" ? "scheduled Saturday job" : "generated on demand"}).</li>
        </ul>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-bold">See the exact data sent to Gemini</summary>
          <pre className="mt-3 max-h-96 overflow-auto rounded-2xl bg-ink p-4 text-[11px] leading-relaxed text-lime">{JSON.stringify(r.input_payload, null, 2)}</pre>
        </details>
      </Card>
      <SourceNote className="mt-4">This report is for information only and is not personalised investment advice. Past performance does not guarantee future returns.</SourceNote>
    </article>
  );
}
