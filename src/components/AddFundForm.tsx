"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Loader2, Plus, Search } from "lucide-react";
import { cx } from "./ui";

type Preview = {
  schemeCode: number; schemeName: string; fundHouse: string | null; category: string | null;
  latestNav: { date: string; value: number }; historyPoints: number; firstDate: string; warning: string | null;
  suggestedBenchmark: { key: string | null; stated: string | null }; roleLabel: string; peerGroup: string | null;
};

export function AddFundForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ schemeCode: number; schemeName: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checking, setChecking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [units, setUnits] = useState("");

  useEffect(() => {
    if (query.trim().length < 3) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await fetch(`/api/schemes/search?q=${encodeURIComponent(query.trim())}`);
        const j = await r.json();
        setResults(r.ok ? j.results : []);
      } finally { setSearching(false); }
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  async function validate(c: string) {
    setError(null); setSuccess(null); setPreview(null);
    if (!/^\d{3,7}$/.test(c)) { setError("A scheme code is a 3–7 digit number, e.g. 120716."); return; }
    setChecking(true);
    try {
      const r = await fetch(`/api/schemes/${c}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setPreview(j);
    } catch (e) { setError(e instanceof Error ? e.message : "Validation failed"); }
    finally { setChecking(false); }
  }

  async function add() {
    if (!preview) return;
    setAdding(true); setError(null);
    try {
      const r = await fetch("/api/funds", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schemeCode: preview.schemeCode, units: units ? Number(units) : null }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setSuccess(`${preview.schemeName} added.${j.notes?.length ? " " + j.notes.join(" ") : " NAV history, benchmark and category data loaded."}`);
      setPreview(null); setCode(""); setUnits(""); setQuery(""); setResults([]);
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add fund"); }
    finally { setAdding(false); }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => { e.preventDefault(); validate(code.trim()); }} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="code">Scheme code</label>
        <input id="code" inputMode="numeric" placeholder="Scheme code, e.g. 120716" value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 7))}
          className="num h-12 flex-1 rounded-full border border-line bg-paper px-5 text-[15px] font-semibold outline-none focus:border-ink" />
        <button disabled={checking || !code} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white disabled:opacity-50">
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Validate
        </button>
      </form>

      <div>
        <label htmlFor="search" className="text-xs font-bold uppercase tracking-wider text-muted">Don&apos;t know the code? Search by name</label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input id="search" placeholder="e.g. parag parikh flexi cap direct" value={query} onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full rounded-full border border-line bg-card pl-11 pr-4 text-sm outline-none focus:border-ink" />
          {searching && <Loader2 className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted" />}
        </div>
        {results.length > 0 && (
          <ul className="mt-2 max-h-64 overflow-auto rounded-2xl border border-line bg-card">
            {results.map((r) => (
              <li key={r.schemeCode}>
                <button type="button" onClick={() => { setCode(String(r.schemeCode)); validate(String(r.schemeCode)); setResults([]); }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-paper">
                  <span className="line-clamp-1">{r.schemeName}</span>
                  <span className="num shrink-0 text-xs font-bold text-muted">#{r.schemeCode}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p role="alert" className="rounded-2xl bg-down/8 px-4 py-3 text-sm font-semibold text-down">{error}</p>}
      {success && <p role="status" className="rounded-2xl bg-mint px-4 py-3 text-sm font-semibold text-forest">{success}</p>}

      {preview && (
        <div className="rounded-3xl border border-ink bg-paper p-5 rise">
          <p className="text-xs font-bold uppercase tracking-wider text-up">✓ Valid scheme found</p>
          <p className="mt-1 text-lg font-extrabold leading-snug">{preview.schemeName}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-muted">Fund house</dt><dd className="font-semibold">{preview.fundHouse ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted">Category</dt><dd className="font-semibold">{preview.category ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted">Latest NAV</dt><dd className="num font-semibold">₹{preview.latestNav.value.toFixed(4)} <span className="text-xs text-muted">({preview.latestNav.date})</span></dd></div>
            <div><dt className="text-xs text-muted">Benchmark we&apos;ll use</dt><dd className="font-semibold">{preview.suggestedBenchmark.stated ?? "None public — category average"}</dd></div>
            <div><dt className="text-xs text-muted">Compared with</dt><dd className="font-semibold">{preview.peerGroup ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted">History</dt><dd className="font-semibold">{preview.historyPoints.toLocaleString()} NAVs since {preview.firstDate}</dd></div>
          </dl>
          {preview.warning && <p className="mt-3 rounded-xl bg-amber/12 px-3 py-2 text-xs font-semibold text-amber">{preview.warning}</p>}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input inputMode="decimal" placeholder="Units you hold (optional)" value={units} onChange={(e) => setUnits(e.target.value.replace(/[^\d.]/g, ""))}
              className="num h-11 rounded-full border border-line bg-card px-4 text-sm outline-none focus:border-ink sm:w-60" />
            <button onClick={add} disabled={adding} className={cx("inline-flex h-11 items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-bold text-ink hover:bg-lime-deep disabled:opacity-60")}>
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {adding ? "Adding & loading data…" : "Add to my portfolio"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
