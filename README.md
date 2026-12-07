# FUNDWISE

**Your personal mutual fund intelligence platform. Understand your money without understanding financial jargon.**

FUNDWISE is built for Meera, a 28-year-old professional with five SIPs: a large-cap index fund, a mid-cap growth fund, a small-cap fund, a short-duration debt fund and an international fund of funds. It does four things:

1. Fetches the latest NAV for each fund **daily**, from AMFI's public data (via MFAPI.in).
2. Computes **week-on-week, month-on-month and year-to-date** returns in deterministic code.
3. Compares each fund with its **stated benchmark index** and its **category average**, which is built from AMFI category peers.
4. Every **Saturday morning** it pulls market context (Nifty 50, Nifty Midcap 150, Nifty Smallcap 100 and macro news). **Gemini Flash** then writes a plain-language report: three sentences per fund, and an overall verdict of *No action needed*, *One fund worth watching* or *Consider reviewing your allocation*, with a specific reason.

Every weekly snapshot is stored in **Supabase** for multi-week trend tracking. Funds are added or removed with a **scheme code in a web form**, with no code changes.

> MESA Cohort C4 · AI and its Applications · Section 1 Final Examination: *Mutual Fund Performance Tracker*.

---

## Links

| | |
|---|---|
| Live app | https://fundwise-three.vercel.app |
| Components Map | [live diagram](https://fundwise-three.vercel.app/components-map.html) ([`public/components-map.html`](public/components-map.html)) · [`docs/COMPONENTS_MAP.md`](docs/COMPONENTS_MAP.md) |
| API reference | [`docs/API.md`](docs/API.md) |
| Database schema | [`supabase/schema.sql`](supabase/schema.sql) · seed: [`supabase/seed.sql`](supabase/seed.sql) |
| Tests | [`tests/`](tests/) (`npm test`) |
| Walkthrough script | [`docs/WALKTHROUGH_SCRIPT.md`](docs/WALKTHROUGH_SCRIPT.md) |

## Features

| Area | What it does |
|---|---|
| **Landing** (`/`) | Editorial landing page. The hero card shows live portfolio numbers when data exists. |
| **Overview** (`/dashboard`) | Portfolio value (if units entered) or equal-weighted return; week, month and YTD returns; 6-month growth chart; health score; verdict; best and weakest fund; market snapshot; fund table with sparklines. |
| **My funds** (`/funds`) | All funds with scheme code, category, latest NAV and its date, returns, gap to yardstick, status. **Add a fund** by scheme code (validate → preview → add) or search by name. **Remove** with one click (soft delete keeps history). |
| **Fund detail** (`/funds/[code]`) | Plain-language explanation, fund vs benchmark vs category chart (1M/3M/6M/1Y), traceable returns table (exact NAV dates used), peer codes, holdings and benchmark override, recent NAV history. |
| **Benchmarks** (`/benchmarks`) | For each fund: fund, benchmark and category bars for week, month and YTD; the gap in percentage points; a historical chart; a source-mapping table for every benchmark. |
| **Market** (`/market`) | Nifty 50, Midcap 150 and Smallcap 100 levels and returns, a trend chart, 7-day macro news tagged by theme, and which of your funds each theme may affect. |
| **Reports** (`/reports`, `/reports/[week]`) | Gemini Saturday reports, a multi-week trend chart built from stored snapshots, week-over-week comparison, and the exact JSON sent to Gemini. |
| **Onboarding** (`/onboarding`) | Optional units and invested amount per fund. Amounts are never assumed. |
| **Settings** (`/settings`) | Connection status, data freshness, cron schedule, job history with per-step results. |

## How the numbers are calculated

All calculations live in [`src/lib/returns.ts`](src/lib/returns.ts) and are unit-tested. **Gemini never calculates anything.**

| Metric | Definition |
|---|---|
| As-of date | Latest NAV date available for that fund |
| Week (1W) | NAV(as-of) ÷ last NAV **on or before** (as-of − 7 days) − 1 |
| Month (1M) | NAV(as-of) ÷ last NAV on or before the same date one month earlier (clamped to month end) − 1 |
| YTD | NAV(as-of) ÷ last NAV on or before **31 Dec of the previous year** − 1 |
| Holidays / weekends | "On or before" picks the last published value. If that value is more than 5 days (1W), 7 days (1M) or 10 days (YTD) from the target date, the window is reported as **insufficient data** (shown as "—"), never guessed. |
| Benchmark return | Same windows, anchored on the **fund's** as-of date |
| vs benchmark / vs category | Fund return − yardstick return, in **percentage points** |
| Category average | Equal-weighted mean return of up to 12 Direct-Growth peers in the same AMFI category (both legacy and current AMFI headers are normalised), with a NAV in the last 7 days, oldest scheme codes first, excluding your own fund. Index funds are compared with funds tracking the same index. US funds are compared with US-equity funds and FoFs. |
| Portfolio return | Value-weighted using the units you hold today (assumes no new SIP money inside the window). Without units, an equal-weighted average, clearly labelled. |
| Fund signal | Behind its yardstick by more than 2 pts on 1M and behind on YTD → *Lagging*. More than 1 pt on 1M or more than 3 pts on YTD → *Worth watching*. Debt funds use tighter thresholds (0.25 / 0.1 / 0.5 pts). |
| Verdict rule | 0 flagged funds → *No action needed* · 1 → *One fund worth watching* · 2+ → *Consider reviewing your allocation*. Gemini is given this recommended verdict and must justify it. |

## Data sources (source-mapping layer)

| Data | Source | Notes |
|---|---|---|
| NAV history, scheme metadata, search | [MFAPI.in](https://www.mfapi.in/) (mirror of AMFI) | Free, no key |
| Official categories and the peer universe | [AMFI NAVAll.txt](https://portal.amfiindia.com/spages/NAVAll.txt) | Free, no key |
| Nifty 50 / 100 / 500 / Next 50 / Midcap 150 / Smallcap 250 / Bank | Yahoo Finance chart API | Price indices (official benchmarks are TRI, about 1–1.5%/yr higher) |
| Nifty Smallcap 100 | Yahoo `SML100CASE.NS` (Zerodha Nifty Smallcap 100 ETF) | **Proxy.** Yahoo publishes no history for `^CNXSC` |
| S&P 500 / Nasdaq-100 in ₹ | Yahoo `^GSPC` / `^NDX` × `USDINR=X` | Converted to INR, matching how Indian FoFs are valued |
| Short-duration debt benchmark | — | CRISIL indices are licensed with no free feed, so the fund is compared with its **category average** (documented in the UI) |
| Macro news | [GNews API](https://gnews.io) when `GNEWS_API_KEY` is set, otherwise Google News RSS | Headlines tagged by deterministic keyword rules |
| AI | Google Gemini Flash (`gemini-3.8-flash` by default) | Server-side only, structured JSON output validated with zod |

## Tech stack

Next.js 15 (App Router, TypeScript) · Tailwind CSS 4 · Recharts · Supabase Postgres · Google Gen AI SDK (Gemini Flash) · Zod · Vitest · Vercel (hosting + Cron).

## Getting started

```bash
git clone <this repo> fundwise && cd fundwise
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000
```

### Database

Create a Supabase project, then run [`supabase/schema.sql`](supabase/schema.sql) followed by [`supabase/seed.sql`](supabase/seed.sql) in the SQL editor. Open the app and press **Refresh data** (or call `POST /api/refresh`) to load NAVs, indices, category averages and news.

### Environment variables

| Variable | Required | Where it's used | How to get it |
|---|---|---|---|
| `SUPABASE_URL` | yes | server | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | server only | Supabase → Project Settings → API Keys (`service_role` or a `sb_secret_…` key) |
| `GEMINI_API_KEY` | yes (reports) | server only | https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | no | server | defaults to `gemini-3.8-flash` |
| `GNEWS_API_KEY` | no | server only | https://gnews.io (falls back to Google News RSS) |
| `CRON_SECRET` | yes (prod) | server only | any long random string; Vercel Cron sends it as a Bearer token |

No variable uses the `NEXT_PUBLIC_` prefix. **No secret ever reaches the browser.** All tables have Row Level Security enabled with no public policies, so only the server's service-role client can read or write.

### Scripts

```bash
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # unit tests (calculations, mapping, parsing, validation)
LIVE=1 npx vitest run tests/live.test.ts   # live integration tests against MFAPI/AMFI/Yahoo/news
npm run build       # production build
```

## Automation

Configured in [`vercel.json`](vercel.json) (Vercel Cron; the Hobby plan allows daily-or-less-frequent jobs):

| Job | Schedule (UTC) | IST | Does |
|---|---|---|---|
| `/api/cron/daily` | `0 18 * * 1-5` | 11:30 PM Mon–Fri | NAVs, benchmarks, category averages, market snapshot, news |
| `/api/cron/weekly` | `30 2 * * 6` | 8:00 AM Saturday | Full refresh, then the Gemini report and stored weekly snapshot |

Both endpoints require `Authorization: Bearer $CRON_SECRET`. They are **idempotent**: every write is an upsert on a natural key (`(scheme_code, nav_date)`, `week_ending`, …), so retries are safe. Every run is logged to `job_runs` and shown on the Settings page. Vercel Hobby cron runs within the scheduled hour, not to the minute.

## Security & limitations

- No login by design (exam rule: links must open without login). Write endpoints are throttled (refresh once per minute, report generation once per 45 s) and validated with zod. Adding a 13th fund is blocked.
- Benchmarks are **price** indices, not total-return indices. This is noted on every comparison.
- Category averages use a deterministic sample of up to 12 peers, not AUM-weighted (AUM has no free API).
- The international fund's NAV reflects the previous US close, so 1-day timing differences against the S&P 500 are expected.
- FUNDWISE is informational and is **not personalised investment advice**.
