// Display formatting (client + server safe).
export function fmtPct(v: number | null | undefined, opts: { sign?: boolean; digits?: number } = {}): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const { sign = true, digits = 2 } = opts;
  const s = (v * 100).toFixed(digits);
  return `${sign && v > 0 ? "+" : ""}${s}%`;
}

/** Percentage points (difference of two returns). */
export function fmtPp(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${v > 0 ? "+" : ""}${(v * 100).toFixed(digits)} pts`;
}

export function fmtINR(v: number | null | undefined, digits = 0): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function fmtNav(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
}

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function tone(v: number | null | undefined): "up" | "down" | "flat" {
  if (v == null || Math.abs(v) < 0.00005) return "flat";
  return v > 0 ? "up" : "down";
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export const SIGNAL_META: Record<string, { label: string; plain: string; cls: string }> = {
  on_track: { label: "On track", plain: "Keeping pace with its yardstick", cls: "bg-mint text-forest" },
  watch: { label: "Worth watching", plain: "Slightly behind its yardstick", cls: "bg-amber/15 text-amber" },
  lagging: { label: "Lagging", plain: "Clearly behind its yardstick", cls: "bg-down/12 text-down" },
  insufficient_data: { label: "Not enough data", plain: "Too little history to judge", cls: "bg-line text-muted" },
};
