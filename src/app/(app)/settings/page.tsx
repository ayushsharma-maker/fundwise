import { CheckCircle2, XCircle, Clock } from "lucide-react";
import { getSystemStatus } from "@/lib/status";
import { formatDate } from "@/lib/dates";
import { timeAgo } from "@/lib/format";
import { Card, Eyebrow, PageHeader, SourceNote, cx } from "@/components/ui";
import { GenerateReportButton, RefreshButton } from "@/components/Actions";

export const dynamic = "force-dynamic";

function Flag({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      {ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-up" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-down" />}
      <div>
        <p className="font-bold">{label}</p>
        <p className="text-xs text-muted">{detail}</p>
      </div>
    </li>
  );
}

export default async function SettingsPage() {
  const s = await getSystemStatus();
  const f = s.freshness;
  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Data & automation"
        sub="Where FUNDWISE's data comes from, when it updates, and whether every connection is healthy. No secrets are ever shown here."
        action={<><RefreshButton /><GenerateReportButton label="Run weekly report now" /></>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <Eyebrow>Connections</Eyebrow>
          <ul className="mt-1 divide-y divide-line">
            <Flag ok={s.config.supabase} label="Supabase database" detail="Stores funds, NAV history, benchmarks, category averages, news and weekly reports." />
            <Flag ok={s.config.gemini} label={`Google Gemini (${s.config.geminiModel})`} detail="Writes the plain-language Saturday report from pre-calculated numbers." />
            <Flag ok={true} label="AMFI / MFAPI.in" detail="Public NAV history and scheme lookup. No key required." />
            <Flag ok={true} label="Yahoo Finance" detail="Nifty 50, Midcap 150, Smallcap 250/100 (ETF proxy), S&P 500, USD/INR daily closes. No key required." />
            <Flag ok={true} label={s.config.gnews ? "GNews API (primary) + Google News RSS (fallback)" : "Google News RSS (GNews key not set)"} detail="Macro headlines from the last 7 days, tagged by fund category." />
            <Flag ok={s.config.cronSecret} label="Cron authentication" detail="Scheduled endpoints reject requests without the CRON_SECRET bearer token." />
          </ul>
        </Card>

        <Card>
          <Eyebrow>Data freshness</Eyebrow>
          {f ? (
            <dl className="mt-3 grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs text-muted">Latest NAV date</dt><dd className="text-lg font-extrabold">{formatDate(f.latestNavDate)}</dd></div>
              <div><dt className="text-xs text-muted">Latest index close</dt><dd className="text-lg font-extrabold">{formatDate(f.latestIndexDate)}</dd></div>
              <div><dt className="text-xs text-muted">News stored</dt><dd className="text-lg font-extrabold">{f.newsCount} <span className="text-xs font-semibold text-muted">({f.newsProvider ?? "—"}, {timeAgo(f.newsFetchedAt)})</span></dd></div>
              <div><dt className="text-xs text-muted">Weekly snapshots</dt><dd className="text-lg font-extrabold">{f.reportCount} <span className="text-xs font-semibold text-muted">latest {formatDate(f.latestReportWeek)}</span></dd></div>
            </dl>
          ) : <p className="mt-3 text-sm text-muted">Database not configured.</p>}
          <div className="mt-6 rounded-2xl bg-paper p-4">
            <p className="text-sm font-extrabold">Automation schedule (Vercel Cron)</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted" /> <b>Daily refresh</b> — Mon–Fri, 11:30 PM IST (18:00 UTC), after AMFI publishes NAVs</li>
              <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-muted" /> <b>Saturday report</b> — Sat, 8:00 AM IST (02:30 UTC): refresh + Gemini report + snapshot</li>
            </ul>
            <p className="mt-2 text-xs text-muted">Jobs are idempotent (upserts on natural keys) and safe to retry. Every run is logged below.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-4 !p-0 overflow-hidden">
        <div className="px-5 pt-5 sm:px-6"><Eyebrow>Job history</Eyebrow></div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-y border-line bg-paper/60 text-left text-[11px] font-bold uppercase tracking-wider text-muted">
                <th className="px-5 py-3 sm:px-6">Job</th><th className="px-3 py-3">Trigger</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Started (IST)</th><th className="px-5 py-3 sm:px-6">Details</th>
              </tr>
            </thead>
            <tbody>
              {s.jobs.length === 0 && <tr><td colSpan={5} className="px-6 py-6 text-center text-muted">No jobs have run yet.</td></tr>}
              {s.jobs.map((j) => {
                const steps = (j.detail as { steps?: { step: string; ok: boolean; detail?: string }[] } | null)?.steps;
                const err = (j.detail as { error?: string } | null)?.error;
                return (
                  <tr key={j.id} className="border-b border-line align-top last:border-0">
                    <td className="px-5 py-3 font-bold sm:px-6">{j.job.replace(/_/g, " ")}</td>
                    <td className="px-3 py-3">{j.trigger}</td>
                    <td className="px-3 py-3">
                      <span className={cx("rounded-full px-2.5 py-1 text-xs font-bold", j.status === "success" ? "bg-mint text-forest" : j.status === "partial" ? "bg-amber/15 text-amber" : j.status === "failed" ? "bg-down/10 text-down" : "bg-line text-muted")}>{j.status}</span>
                    </td>
                    <td className="num px-3 py-3 text-xs">{new Date(j.started_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-5 py-3 text-xs text-muted sm:px-6">
                      {steps ? steps.map((st) => <span key={st.step} className={cx("mr-2 inline-block", !st.ok && "text-down")}>{st.ok ? "✓" : "✗"} {st.step}{!st.ok && st.detail ? `: ${st.detail.slice(0, 120)}` : ""}</span>) : err ? <span className="text-down">{err.slice(0, 200)}</span> : JSON.stringify(j.detail ?? {}).slice(0, 140)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <SourceNote className="mt-4">FUNDWISE is an informational tool and does not provide personalised investment advice. No login is required by design for this single-portfolio demo.</SourceNote>
    </>
  );
}
