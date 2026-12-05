// Date helpers. All market dates are plain calendar dates ("YYYY-MM-DD"),
// interpreted in Indian Standard Time (UTC+05:30) where "today" matters.

const DAY_MS = 86_400_000;

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Parse "YYYY-MM-DD" as a UTC midnight Date (no timezone drift). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** MFAPI uses "DD-MM-YYYY". */
export function fromDDMMYYYY(s: string): string {
  const [d, m, y] = s.split("-");
  return `${y}-${m}-${d}`;
}

/** AMFI NAVAll uses "04-Dec-2026". */
const MONTHS: Record<string, string> = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
};
export function fromDDMonYYYY(s: string): string | null {
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(s.trim());
  if (!m || !MONTHS[m[2]]) return null;
  return `${m[3]}-${MONTHS[m[2]]}-${m[1]}`;
}

export function addDays(iso: string, days: number): string {
  return toISODate(new Date(parseISODate(iso).getTime() + days * DAY_MS));
}

/** Same day-of-month N months earlier, clamped to month end (31 Mar -> 28/29 Feb). */
export function subtractMonths(iso: string, months: number): string {
  const d = parseISODate(iso);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() - months;
  const target = new Date(Date.UTC(y, m, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), lastDay));
  return toISODate(target);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / DAY_MS);
}

/** 31 December of the previous calendar year — the YTD base date. */
export function previousYearEnd(iso: string): string {
  return `${Number(iso.slice(0, 4)) - 1}-12-31`;
}

/** Current calendar date in IST. */
export function todayIST(now: Date = new Date()): string {
  return toISODate(new Date(now.getTime() + 5.5 * 3_600_000));
}

/** The Saturday on or after the given date — the "week ending" key of a report. */
export function weekEndingFor(iso: string): string {
  const dow = parseISODate(iso).getUTCDay(); // 0 Sun .. 6 Sat
  return addDays(iso, (6 - dow + 7) % 7);
}

export function formatDate(iso: string | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return "—";
  return parseISODate(iso.slice(0, 10)).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC", ...opts,
  });
}
