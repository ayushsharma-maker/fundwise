"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

type F = { code: number; name: string; role: string | null; units: number | null; invested: number | null; nav: number | null };

export function HoldingsForm({ funds }: { funds: F[] }) {
  const router = useRouter();
  const [vals, setVals] = useState(() => Object.fromEntries(funds.map((f) => [f.code, { units: f.units?.toString() ?? "", invested: f.invested?.toString() ?? "" }])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(skip = false) {
    setBusy(true); setErr(null);
    try {
      if (!skip) {
        for (const f of funds) {
          const v = vals[f.code];
          const r = await fetch(`/api/funds/${f.code}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ units: v.units === "" ? null : Number(v.units), investedAmount: v.invested === "" ? null : Number(v.invested) }),
          });
          if (!r.ok) throw new Error((await r.json()).error ?? "Save failed");
        }
      }
      router.push("/dashboard");
      router.refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : "Save failed"); setBusy(false); }
  }

  const input = "num h-11 w-full rounded-full border border-line bg-paper px-4 text-sm font-semibold outline-none focus:border-ink";
  return (
    <div>
      <div className="space-y-3">
        {funds.map((f) => {
          const v = vals[f.code];
          const value = v.units && f.nav ? Number(v.units) * f.nav : null;
          return (
            <div key={f.code} className="grid gap-3 rounded-3xl border border-line bg-card p-4 sm:grid-cols-[1.4fr_1fr_1fr] sm:items-end">
              <div>
                <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-lime">{f.role ?? "Fund"}</span>
                <p className="mt-2 font-extrabold leading-snug">{f.name.split(" - ")[0]}</p>
                <p className="text-xs text-muted">#{f.code}{value != null && <> · worth about ₹{Math.round(value).toLocaleString("en-IN")} today</>}</p>
              </div>
              <label className="text-xs font-bold text-muted">Units held
                <input className={input + " mt-1"} inputMode="decimal" placeholder="e.g. 152.38" value={v.units}
                  onChange={(e) => setVals((s) => ({ ...s, [f.code]: { ...s[f.code], units: e.target.value.replace(/[^\d.]/g, "") } }))} />
              </label>
              <label className="text-xs font-bold text-muted">Total invested ₹ (optional)
                <input className={input + " mt-1"} inputMode="decimal" placeholder="e.g. 36000" value={v.invested}
                  onChange={(e) => setVals((s) => ({ ...s, [f.code]: { ...s[f.code], invested: e.target.value.replace(/[^\d.]/g, "") } }))} />
              </label>
            </div>
          );
        })}
      </div>
      {err && <p role="alert" className="mt-3 text-sm font-semibold text-down">{err}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button onClick={() => save()} disabled={busy} className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save and open my dashboard <ArrowRight className="h-4 w-4" />
        </button>
        <button onClick={() => save(true)} disabled={busy} className="h-12 rounded-full px-5 text-sm font-bold text-muted hover:text-ink">Skip for now</button>
      </div>
    </div>
  );
}
