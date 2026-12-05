"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { cx } from "./ui";

async function post(url: string, init?: RequestInit) {
  const res = await fetch(url, { method: "POST", ...init });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json;
}

const btn = "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60";

export function RefreshButton({ label = "Refresh data" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [, start] = useTransition();
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        className={cx(btn, "border border-line bg-card hover:border-ink")}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("Fetching live NAVs, indices and news…");
          try {
            const r = await post("/api/refresh");
            const failed = (r.steps as { ok: boolean; step: string }[]).filter((s) => !s.ok).map((s) => s.step);
            setMsg(failed.length ? `Done with issues: ${failed.join(", ")}` : "Data refreshed");
            start(() => router.refresh());
          } catch (e) {
            setMsg(e instanceof Error ? e.message : "Refresh failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <RefreshCw className={cx("h-4 w-4", busy && "animate-spin")} /> {busy ? "Refreshing…" : label}
      </button>
      {msg && <span className="text-xs text-muted" role="status">{msg}</span>}
    </div>
  );
}

export function GenerateReportButton({ label = "Generate this week's report" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        className={cx(btn, "bg-lime text-ink hover:bg-lime-deep")}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("Gemini is reading this week's numbers… (~20s)");
          try {
            const r = await post("/api/reports/generate");
            setMsg("Report ready");
            router.push(`/reports/${r.weekEnding}`);
            router.refresh();
          } catch (e) {
            setMsg(e instanceof Error ? e.message : "Generation failed");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Sparkles className={cx("h-4 w-4", busy && "animate-pulse")} /> {busy ? "Writing report…" : label}
      </button>
      {msg && <span className="max-w-xs text-xs text-muted" role="status">{msg}</span>}
    </div>
  );
}

export function RemoveFundButton({ code, name }: { code: number; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      aria-label={`Remove ${name}`}
      title="Remove from portfolio"
      disabled={busy}
      className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-down hover:text-down disabled:opacity-50"
      onClick={async () => {
        if (!confirm(`Remove ${name} from your portfolio? Its stored history is kept, and you can add it back any time.`)) return;
        setBusy(true);
        try {
          const res = await fetch(`/api/funds/${code}`, { method: "DELETE" });
          if (!res.ok) throw new Error((await res.json()).error ?? "Failed");
          router.refresh();
        } catch (e) {
          alert(e instanceof Error ? e.message : "Could not remove fund");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
