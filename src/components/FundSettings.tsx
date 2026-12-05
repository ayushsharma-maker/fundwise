"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";

export function FundSettings({ code, units, invested, benchmarkKey, benchmarks }: {
  code: number; units: number | null; invested: number | null; benchmarkKey: string | null;
  benchmarks: { key: string; name: string; available: boolean }[];
}) {
  const router = useRouter();
  const [u, setU] = useState(units?.toString() ?? "");
  const [inv, setInv] = useState(invested?.toString() ?? "");
  const [b, setB] = useState(benchmarkKey ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/funds/${code}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ units: u === "" ? null : Number(u), investedAmount: inv === "" ? null : Number(inv), benchmarkKey: b || null }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setMsg(b !== (benchmarkKey ?? "") ? "Saved. Press “Refresh data” to load the new benchmark's history." : "Saved");
      router.refresh();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Save failed"); }
    finally { setBusy(false); }
  }

  const input = "num h-11 w-full rounded-full border border-line bg-paper px-4 text-sm font-semibold outline-none focus:border-ink";
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-3">
      <label className="block text-xs font-bold text-muted">Units held
        <input className={input + " mt-1"} inputMode="decimal" value={u} onChange={(e) => setU(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 152.384" />
      </label>
      <label className="block text-xs font-bold text-muted">Amount invested (₹, optional)
        <input className={input + " mt-1"} inputMode="decimal" value={inv} onChange={(e) => setInv(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 36000" />
      </label>
      <label className="block text-xs font-bold text-muted">Benchmark
        <select className={input + " mt-1"} value={b} onChange={(e) => setB(e.target.value)}>
          <option value="">None — use category average</option>
          {benchmarks.map((x) => <option key={x.key} value={x.key}>{x.name}{x.available ? "" : " (no public data)"}</option>)}
        </select>
      </label>
      <button disabled={busy} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm font-bold text-white disabled:opacity-60">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
      </button>
      {msg && <p className="text-xs text-muted" role="status">{msg}</p>}
    </form>
  );
}
