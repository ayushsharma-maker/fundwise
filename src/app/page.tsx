import Link from "next/link";
import { ArrowRight, ArrowUpRight, LineChart, Scale, Newspaper, Sparkles, Database, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { DeltaPill } from "@/components/ui";
import { getPortfolioAnalytics, type PortfolioAnalytics } from "@/lib/analytics";
import { isDbConfigured } from "@/lib/supabase";
import { formatDate } from "@/lib/dates";
import { fmtPct } from "@/lib/format";

export const dynamic = "force-dynamic";

async function loadLive(): Promise<PortfolioAnalytics | null> {
  if (!isDbConfigured()) return null;
  try {
    const pa = await getPortfolioAnalytics();
    return pa.funds.some((f) => f.latestNav) ? pa : null;
  } catch {
    return null;
  }
}

export default async function Landing() {
  const live = await loadLive();
  return (
    <div className="bg-ink text-white">
      {/* NAV */}
      <header className="mx-auto flex max-w-[1240px] items-center justify-between px-5 py-5 sm:px-8">
        <Logo dark />
        <nav className="flex items-center gap-2">
          <Link href="/reports" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-white/70 hover:text-white sm:inline-flex">Weekly reports</Link>
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink hover:bg-lime">
            Open dashboard <ArrowUpRight className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      {/* HERO */}
      <section className="mx-auto grid max-w-[1240px] gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.25fr_1fr] lg:pt-16">
        <div className="rise">
          <span className="inline-flex rounded-full border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-white/70">
            Personal mutual fund intelligence
          </span>
          <h1 className="display mt-6 text-[clamp(3rem,8vw,6.6rem)] font-extrabold">
            Understand your money.
            <br />
            <span className="text-lime">Skip the jargon.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
            FUNDWISE tracks your funds every day, checks each one against the index it&apos;s meant to beat and against similar funds,
            reads the week&apos;s market news, and sends you a plain-English report every Saturday morning.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-full bg-lime px-6 py-3.5 text-[15px] font-bold text-ink hover:bg-lime-deep">
              See my portfolio <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/onboarding" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-6 py-3.5 text-[15px] font-bold text-white hover:border-white">
              Set up my funds
            </Link>
          </div>
          <p className="mt-10 max-w-sm text-[11px] uppercase leading-relaxed tracking-[0.14em] text-white/40">
            Live data from AMFI, NSE indices &amp; news. Gemini writes the words. Code calculates every number.
          </p>
        </div>

        {/* LIVE CARD STACK */}
        <div className="relative mx-auto w-full max-w-[420px] rise" style={{ animationDelay: "120ms" }}>
          <div className="rounded-[2.5rem] bg-paper p-5 text-ink shadow-[0_40px_120px_-30px_rgba(200,241,53,0.35)]">
            <p className="display text-[2.6rem] font-extrabold leading-[0.9]">Good morning,<br />Meera</p>
            <p className="mt-2 text-sm font-semibold text-muted">Your Saturday check-in</p>
            <div className="rings grid-map mt-5 rounded-[1.75rem] bg-ink p-5 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/50">Portfolio · this week</p>
              {live ? (
                <>
                  <div className="mt-2 flex items-end justify-between">
                    <p className="display num text-5xl font-extrabold">{fmtPct(live.portfolioReturns["1W"])}</p>
                    <DeltaPill value={live.portfolioReturns.YTD} />
                  </div>
                  <p className="mt-1 text-xs text-white/50">YTD on the right · NAVs as of {formatDate(live.asOf)}</p>
                </>
              ) : (
                <p className="mt-3 text-sm text-white/60">Live numbers appear here once data has been fetched.</p>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-full bg-lime px-5 py-4">
              <div>
                <p className="text-base font-extrabold">{live ? live.verdict : "Weekly verdict"}</p>
                <p className="text-xs font-semibold text-ink/60">{live ? live.health.detail.split(" over")[0] : "Every Saturday, 8:00 AM"}</p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-lime"><ArrowRight className="h-4 w-4" /></span>
            </div>
            {live && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-3xl bg-card p-4">
                  <p className="display num text-3xl font-extrabold">{live.funds.length}</p>
                  <p className="text-xs font-semibold text-muted">funds tracked</p>
                </div>
                <div className="rounded-3xl bg-ink p-4 text-white">
                  <p className="display num text-3xl font-extrabold text-lime">{live.health.score}</p>
                  <p className="text-xs font-semibold text-white/60">health score</p>
                </div>
              </div>
            )}
          </div>
          <div className="absolute -left-6 top-1/2 hidden rounded-2xl bg-charcoal px-4 py-3 text-sm shadow-2xl sm:block">
            <p className="text-[11px] text-white/50">Data status</p>
            <p className="flex items-center gap-2 font-bold">Live <span className="h-2 w-2 rounded-full bg-lime" /></p>
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section className="bg-paper text-ink">
        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">The problem</p>
          <h2 className="display mt-3 max-w-3xl text-5xl font-extrabold sm:text-6xl">Your fund app shows the NAV. It doesn&apos;t tell you if that&apos;s good.</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              { k: "01", t: "Numbers without context", b: "A fund is up 2%. Is that good? Not if its index rose 4%. FUNDWISE always shows the yardstick." },
              { k: "02", t: "Market or my fund?", b: "When a fund falls, it helps to know whether the whole market fell too. We separate market moves from fund-specific ones." },
              { k: "03", t: "No more 'is this okay?' screenshots", b: "Every Saturday you get a three-sentence note per fund and one clear verdict, written in plain language." },
            ].map((x) => (
              <div key={x.k} className="rounded-[var(--radius-card)] border border-line bg-card p-6">
                <p className="display text-lime-deep text-4xl font-extrabold">{x.k}</p>
                <p className="mt-6 text-xl font-extrabold">{x.t}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{x.b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">How it works</p>
        <h2 className="display mt-3 max-w-3xl text-5xl font-extrabold sm:text-6xl">
          Code does the maths. <span className="text-lime">AI does the explaining.</span>
        </h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { i: Database, t: "Daily NAVs", b: "Latest NAV for each fund from AMFI via MFAPI, every weekday." },
            { i: Scale, t: "Fair comparisons", b: "Week, month and year-to-date returns vs the fund's benchmark and its category average." },
            { i: Newspaper, t: "Market context", b: "Nifty 50, Midcap 150, Smallcap 100 and the week's macro headlines." },
            { i: Sparkles, t: "Saturday report", b: "Gemini Flash turns the verified numbers into a plain-language note, with a clear verdict." },
          ].map(({ i: Icon, t, b }) => (
            <div key={t} className="rounded-[var(--radius-card)] bg-charcoal p-6">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-lime text-ink"><Icon className="h-5 w-5" /></span>
              <p className="mt-6 text-lg font-extrabold">{t}</p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">{b}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="flex items-start gap-4 rounded-[var(--radius-card)] border border-white/10 p-6">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-lime" />
            <p className="text-sm leading-relaxed text-white/70"><b className="text-white">Every number is traceable.</b> Each figure shows its source and date. Gemini only receives numbers that were already calculated, and is told to say &ldquo;coincided with&rdquo;, not &ldquo;caused by&rdquo;.</p>
          </div>
          <div className="flex items-start gap-4 rounded-[var(--radius-card)] border border-white/10 p-6">
            <LineChart className="mt-0.5 h-6 w-6 shrink-0 text-lime" />
            <p className="text-sm leading-relaxed text-white/70"><b className="text-white">Weekly snapshots, kept forever.</b> Each Saturday&apos;s report and numbers are stored, so you can see how your funds trended week after week.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1240px] px-5 pb-16 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[2.5rem] bg-lime p-8 text-ink sm:flex-row sm:items-center sm:p-12">
          <p className="display max-w-xl text-4xl font-extrabold sm:text-5xl">Every number earns its place. No decoration. Just your money.</p>
          <Link href="/dashboard" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-6 py-3.5 font-bold text-white hover:bg-graphite">
            Open FUNDWISE <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <footer className="mt-10 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row">
          <p>FUNDWISE is an informational tool and does not give personalised investment advice. Mutual fund investments are subject to market risks.</p>
          <p>Data: AMFI · MFAPI.in · Yahoo Finance · GNews / Google News · AI: Google Gemini Flash</p>
        </footer>
      </section>
    </div>
  );
}
