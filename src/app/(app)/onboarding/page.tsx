import Link from "next/link";
import { getPortfolioAnalytics } from "@/lib/analytics";
import { isDbConfigured } from "@/lib/supabase";
import { Card, ErrorState, Eyebrow } from "@/components/ui";
import { HoldingsForm } from "@/components/HoldingsForm";
import { NotConfigured } from "@/components/NotConfigured";

export const dynamic = "force-dynamic";

export default async function Onboarding() {
  if (!isDbConfigured()) return <NotConfigured />;
  let pa;
  try {
    pa = await getPortfolioAnalytics();
  } catch (e) {
    return <ErrorState message={e instanceof Error ? e.message : String(e)} />;
  }
  return (
    <div className="mx-auto max-w-4xl">
      <div className="rounded-[2.25rem] bg-ink p-7 text-white sm:p-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/50">Set up · 2 minutes</p>
        <h1 className="display mt-4 text-5xl font-extrabold sm:text-6xl">Let&apos;s get your <span className="text-lime">funds</span> in.</h1>
        <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
          {["Your funds are already tracked by scheme code.", "Optionally add the units you hold so we can show ₹ values.", "Every Saturday you'll get a plain-language report."].map((t, i) => (
            <li key={t} className="rounded-2xl bg-white/[0.06] p-4"><span className="display text-2xl font-extrabold text-lime">0{i + 1}</span><p className="mt-2 text-white/75">{t}</p></li>
          ))}
        </ol>
      </div>

      <Card className="mt-4">
        <Eyebrow>Step 1 · Your funds</Eyebrow>
        <p className="mt-1 text-sm text-muted">
          These {pa.funds.length} funds are being tracked. Need a different one? <Link href="/funds" className="font-bold text-ink underline">Add or remove funds</Link> with a scheme code.
        </p>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Step 2 · What you hold (optional)</p>
        <p className="mb-4 mt-1 text-sm text-muted">Find units on your CAS statement or fund app. FUNDWISE never assumes amounts — leave blank and returns are shown as percentages only.</p>
        <HoldingsForm
          funds={pa.funds.map((f) => ({
            code: f.fund.scheme_code, name: f.fund.scheme_name, role: f.fund.role_label,
            units: f.fund.units != null ? Number(f.fund.units) : null,
            invested: f.fund.invested_amount != null ? Number(f.fund.invested_amount) : null,
            nav: f.latestNav?.value ?? null,
          }))}
        />
      </Card>
    </div>
  );
}
