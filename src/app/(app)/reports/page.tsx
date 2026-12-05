import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { db, isDbConfigured } from "@/lib/supabase";
import { listReports } from "@/lib/reports";
import { formatDate } from "@/lib/dates";
import { isGeminiConfigured } from "@/lib/gemini";
import { Card, EmptyState, ErrorState, Eyebrow, PageHeader, SourceNote, cx } from "@/components/ui";
import { FUND_COLORS, WeeklyTrend } from "@/components/charts";
import { GenerateReportButton } from "@/components/Actions";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

const VERDICT_CLS: Record<string, string> = {
  "No action needed": "bg-lime text-ink",
  "One fund worth watching": "bg-amber/20 text-ink",
  "Consider reviewing your allocation": "bg-down text-white",
};

export default async function ReportsPage() {
  if (!isDbConfigured()) return <NotConfigured />;
  let reports, rows: { report_id: string; scheme_code: number; scheme_name: string; role_label: string | null; fund_1w: number | null }[] = [];
  try {
    reports = await listReports();
    if (reports.length) {
      const { data } = await db().from("report_fund_summaries").select("report_id, scheme_code, scheme_name, role_label, fund_1w").in("report_id", reports.map((r) => r.id));
      rows = data ?? [];
    }
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : String(e)} />;
  }

  // Multi-week trend: weekly return per fund across stored snapshots
  const funds = [...new Map(rows.map((r) => [r.scheme_code, r])).values()];
  const trend = [...reports].reverse().map((r) => {
    const row: Record<string, string | number | null> = { week: r.week_ending };
    for (const f of funds) {
      const s = rows.find((x) => x.report_id === r.id && x.scheme_code === f.scheme_code);
      row[`f${f.scheme_code}`] = s?.fund_1w != null ? Math.round(Number(s.fund_1w) * 10000) / 100 : null;
    }
    return row;
  });

  return (
    <>
      <PageHeader
        eyebrow="Weekly reports"
        title="Saturday reports"
        sub="Every Saturday at 8:00 AM IST, FUNDWISE refreshes the data and Gemini Flash writes a plain-language note for each fund. Every report and its numbers are stored as a weekly snapshot."
        action={isGeminiConfigured() ? <GenerateReportButton /> : <span className="text-xs text-muted">Gemini key not configured</span>}
      />

      {reports.length === 0 ? (
        <EmptyState title="No reports yet" body="The first report is generated automatically on Saturday morning — or generate one now with the button above." />
      ) : (
        <>
          {reports.length >= 1 && (
            <Card className="mb-4">
              <Eyebrow>Multi-week trend · weekly return of each fund</Eyebrow>
              <p className="mb-3 mt-1 text-sm text-muted">Built from the stored Saturday snapshots ({reports.length} week{reports.length > 1 ? "s" : ""} so far). Grows automatically each week.</p>
              <WeeklyTrend rows={trend} series={funds.map((f, i) => ({ key: `f${f.scheme_code}`, label: f.role_label ?? f.scheme_name, color: FUND_COLORS[i % FUND_COLORS.length] }))} />
            </Card>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {reports.map((r, i) => (
              <Link key={r.id} href={`/reports/${r.week_ending}`} className={cx("group rounded-[var(--radius-card)] p-6 transition", i === 0 ? "bg-ink text-white md:col-span-2" : "border border-line bg-card hover:border-ink")}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className={cx("text-[11px] font-bold uppercase tracking-[0.14em]", i === 0 ? "text-white/50" : "text-muted")}>{i === 0 ? "Latest · " : ""}Week ending {formatDate(r.week_ending)}</p>
                    <p className={cx("display mt-3 font-extrabold", i === 0 ? "text-4xl" : "text-2xl")}>{r.overall_verdict}</p>
                  </div>
                  <ArrowUpRight className="h-5 w-5 shrink-0 opacity-60 group-hover:opacity-100" />
                </div>
                <p className={cx("mt-3 line-clamp-3 text-sm leading-relaxed", i === 0 ? "text-white/70" : "text-muted")}>{r.overall_reason}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={cx("rounded-full px-2.5 py-1 font-bold", VERDICT_CLS[r.overall_verdict ?? ""] ?? "bg-line")}>{r.overall_verdict}</span>
                  <span className={i === 0 ? "text-white/50" : "text-muted"}>NAVs as of {formatDate(r.data_as_of)} · {r.trigger === "cron" ? "scheduled" : "manual"} · {r.model}</span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
      <SourceNote className="mt-4">Reports are informational and are not personalised investment advice.</SourceNote>
    </>
  );
}
