# FUNDWISE API reference

All routes are Next.js Route Handlers under `src/app/api`. Responses are JSON with `Cache-Control: no-store`. Errors look like `{ "error": "message" }` with an appropriate HTTP status. No route returns secrets.

## Funds

### `GET /api/funds`
Active funds in the portfolio.
```json
{ "funds": [{ "scheme_code": 120716, "scheme_name": "UTI Nifty 50 Index Fund - Direct Plan - Growth", "role_label": "Large-cap index", "benchmark_key": "NIFTY50", "peer_group_key": "idx-nifty-50-index-funds", "units": null, "...": "..." }] }
```

### `POST /api/funds`
Add or re-activate a fund. Body:
```json
{ "schemeCode": 122639, "units": 120.5, "investedAmount": 50000, "roleLabel": "Flexi cap" }
```
Only `schemeCode` is required. Validates against MFAPI, then fills in metadata, loads NAV history, auto-maps the benchmark, builds the category peer group and computes category averages.
- `201` `{ ok, fund, notes[] }`
- `400` invalid code or 12-fund limit · `404` unknown scheme · `409` already tracked

### `PATCH /api/funds/:code`
```json
{ "units": 152.38, "investedAmount": 36000, "benchmarkKey": "NIFTY100", "roleLabel": "Large-cap" }
```
Every field is optional. `benchmarkKey: null` switches the fund to category-average comparison.

### `DELETE /api/funds/:code`
Soft-removes a fund (`is_active = false`). NAV history and past reports are kept. `404` if the fund isn't active.

## Scheme lookup

### `GET /api/schemes/search?q=parag parikh flexi`
Up to 12 matches, Direct-Growth plans first: `{ results: [{ schemeCode, schemeName }] }`.

### `GET /api/schemes/:code`
Validates a scheme and previews what will be tracked:
```json
{ "schemeCode": 118989, "schemeName": "HDFC Mid Cap Fund - Direct Plan - Growth Option", "fundHouse": "HDFC Mutual Fund",
  "category": "Equity Scheme - Mid Cap Fund", "latestNav": { "date": "2026-12-04", "value": 231.595 },
  "historyPoints": 3200, "firstDate": "2013-01-01", "stale": false, "warning": null,
  "suggestedBenchmark": { "key": "MIDCAP150", "stated": "Nifty Midcap 150 TRI" }, "roleLabel": "Mid-cap",
  "peerGroup": "Mid Cap Fund" }
```

## Data refresh & reports

### `POST /api/refresh`
Manual full refresh (the same code as the daily cron). Throttled to one run per 60 s (`429`).
```json
{ "jobId": "…", "status": "success|partial|failed",
  "steps": [{ "step": "amfi_navall", "ok": true, "count": 14000 }, { "step": "fund_nav", "ok": true, "count": 5 },
            { "step": "benchmarks", "ok": true, "detail": "NIFTY50:496, …" }, { "step": "category_averages", "ok": true },
            { "step": "market_snapshots", "ok": true }, { "step": "news", "ok": true, "count": 30 }] }
```

### `POST /api/reports/generate`
Generates (or regenerates) this week's Gemini report. Refreshes data first if the last refresh is more than 12 h old. Upserts on `week_ending` (the Saturday on or after today, IST). Throttled to once per 45 s.
`200 { ok: true, weekEnding, reportId }` · `503` Gemini not configured · `502` Gemini/validation failure.

### `GET /api/reports`
`{ reports: [{ id, week_ending, data_as_of, overall_verdict, overall_reason, generated_at, trigger, model }] }`

### `GET /api/reports/:weekEnding` (YYYY-MM-DD)
Full report with `market_summary`, `rule_verdict`, `input_payload` (the exact JSON sent to Gemini) and `report_fund_summaries[]` (three-sentence summary plus the stored numbers).

## Scheduled jobs (Vercel Cron)

Both require the header `Authorization: Bearer <CRON_SECRET>` and return `401` otherwise.

| Route | Schedule | Action |
|---|---|---|
| `GET /api/cron/daily` | `0 18 * * 1-5` (11:30 PM IST) | `refreshAll` |
| `GET /api/cron/weekly` | `30 2 * * 6` (Sat 8:00 AM IST) | `refreshAll` then `generateWeeklyReport` |

## Health

### `GET /api/health`
```json
{ "config": { "supabase": true, "gemini": true, "geminiModel": "gemini-3.8-flash", "gnews": false, "cronSecret": true },
  "jobs": [ … last 15 job runs … ],
  "freshness": { "latestNavDate": "2026-12-04", "latestIndexDate": "2026-12-04", "newsCount": 30, "newsProvider": "google_news_rss",
                 "reportCount": 1, "latestReportWeek": "2026-12-05" } }
```
