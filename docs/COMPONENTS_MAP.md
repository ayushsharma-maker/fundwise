# FUNDWISE: Components Map (technical explanation)

Visual diagram: [`public/components-map.html`](../public/components-map.html), served live at `/components-map.html` on the deployment. A PDF export is in `docs/components-map.pdf`.

FUNDWISE is a Next.js 15 application deployed on Vercel. It has four layers, and every component listed here exists in the repository at the path shown.

```
Browser ──► Next.js pages (server components + client islands)
              │ fetch()                       ▲ HTML
              ▼                               │
          API routes (src/app/api) ◄── Vercel Cron (daily, Saturday)
              │
              ▼
          Server modules (src/lib)  ── deterministic maths, mapping, orchestration
           │            │                │
           ▼            ▼                ▼
   Public data APIs   Supabase Postgres   Gemini Flash (words only)
   MFAPI · AMFI ·     12 tables, RLS      structured JSON, zod-validated
   Yahoo · GNews/RSS
```

## 1. Frontend components

| Component | Path | Responsibility |
|---|---|---|
| Landing page | `src/app/page.tsx` | Pilo-style editorial landing; hero card shows the live portfolio return and verdict |
| App shell | `src/app/(app)/layout.tsx`, `src/components/AppNav.tsx` | Desktop sidebar, mobile top bar and floating pill nav |
| Overview | `src/app/(app)/dashboard/page.tsx` | Portfolio value/return, 1W/1M/YTD, 6-month chart, health score, verdict, best/weakest fund, market mini, fund table |
| My funds | `src/app/(app)/funds/page.tsx` | Fund cards (scheme code, NAV and date, returns, gap, signal) plus fund management |
| AddFundForm | `src/components/AddFundForm.tsx` | Scheme-code entry, name search, validation preview, add with optional units |
| RemoveFundButton, RefreshButton, GenerateReportButton | `src/components/Actions.tsx` | Client actions calling the API, with loading, error and success states |
| Fund detail | `src/app/(app)/funds/[code]/page.tsx` | Plain-language gap sentences, comparison chart, traceable returns table, NAV history |
| FundSettings | `src/components/FundSettings.tsx` | Units, invested amount, benchmark override |
| Benchmarks | `src/app/(app)/benchmarks/page.tsx` | Fund vs benchmark vs category bars and chart; source-mapping table |
| Market | `src/app/(app)/market/page.tsx` | Three indices, trend chart, tagged news, theme → fund impact |
| Reports | `src/app/(app)/reports/page.tsx`, `reports/[week]/page.tsx` | Report list, multi-week trend from snapshots, report detail with Gemini input |
| Onboarding | `src/app/(app)/onboarding/page.tsx`, `src/components/HoldingsForm.tsx` | Optional holdings capture (no assumed amounts) |
| Settings | `src/app/(app)/settings/page.tsx` | Connection flags, freshness, cron schedule, job log |
| UI kit | `src/components/ui.tsx`, `charts.tsx`, `Logo.tsx` | Delta, DeltaPill, Tip (glossary tooltips), Card, SignalBadge, Empty/Error states; Recharts ComparisonChart, PortfolioChart, Sparkline, WeeklyTrend |
| States | `src/app/(app)/loading.tsx`, `error.tsx`, `src/app/not-found.tsx` | Skeleton loading, recoverable error boundary, 404 |

## 2. Backend modules (API routes)

| Route | Method | Purpose |
|---|---|---|
| `/api/funds` | GET, POST | List funds; add a fund by scheme code → `onboardFund` |
| `/api/funds/[code]` | PATCH, DELETE | Update holdings or benchmark; soft-remove |
| `/api/schemes/search` | GET | Name search (MFAPI) |
| `/api/schemes/[code]` | GET | Validate a code and preview the benchmark and peer group |
| `/api/refresh` | POST | Manual full refresh (throttled) |
| `/api/reports/generate` | POST | Manual weekly report (throttled; same path as cron) |
| `/api/reports`, `/api/reports/[week]` | GET | Report history and detail |
| `/api/cron/daily` | GET | Vercel Cron, Mon–Fri 18:00 UTC; `CRON_SECRET` required |
| `/api/cron/weekly` | GET | Vercel Cron, Sat 02:30 UTC; refresh then Gemini report |
| `/api/health` | GET | Config and freshness, no secrets |

Full request and response shapes: [`docs/API.md`](API.md).

## 3. Server modules (data processing)

| Module | Key functions | Notes |
|---|---|---|
| `src/lib/pipeline.ts` | `refreshAll`, `syncFund`, `onboardFund`, `refreshBenchmark`, `refreshPeerGroup`, `buildCategoryIndex`, `refreshNews`, `startJob`/`finishJob` | Orchestrates every fetch. Each step is isolated (one failure leaves the rest running, giving status `partial`). All writes are upserts on natural keys. |
| `src/lib/returns.ts` | `computeReturn`, `computeAllReturns`, `valueOnOrBefore`, `excess`, `mean`, `combineSeries`, `portfolioReturn`, `rebase`, `fundSignal`, `ruleVerdict` | Pure, unit-tested financial maths |
| `src/lib/dates.ts` | `subtractMonths`, `previousYearEnd`, `weekEndingFor`, `todayIST` | Calendar-date handling (IST) |
| `src/lib/mapping.ts` | `suggestBenchmark`, `peerGroupFor`, `selectPeers`, `roleLabelFor`, `isDebtCategory` | Source-mapping layer for benchmarks and category peers |
| `src/lib/analytics.ts` | `getPortfolioAnalytics`, `getRecentNews` | Read model: loads stored series and computes everything the UI shows |
| `src/lib/reports.ts` | `buildReportInput`, `generateWeeklyReport`, `listReports`, `getReport` | Builds the Gemini payload; stores the report and snapshot |
| `src/lib/gemini.ts`, `src/lib/text.ts` | `generateReportWithGemini`, `SYSTEM_PROMPT`, `ReportSchema`, `countSentences` | Gemini call with responseSchema, zod validation, 3-sentence check, retries |
| `src/lib/explain.ts` | `explainGap`, `marketOrFund` | Deterministic plain-language sentences (no AI) |
| `src/lib/sources/*` | `fetchSchemeHistory`, `searchSchemes`, `fetchAmfiSchemes`, `parseNavAll`, `normaliseCategory`, `fetchYahooDaily`, `fetchMacroNews`, `tagHeadline` | External adapters with timeout and retry (`http.ts`) |
| `src/lib/supabase.ts`, `api.ts`, `status.ts` | `db`, `selectAll`, `upsertChunked`, `isAuthorizedCron`, `recentlyRan`, `getSystemStatus` | Infrastructure |

## 4. External integrations

| Integration | Used for | Auth | Failure handling |
|---|---|---|---|
| MFAPI.in | NAV history, scheme metadata, search | none | retry ×2; add-fund returns a clear 404 or 502 |
| AMFI NAVAll.txt | categories, peer universe | none | category step marked failed; other steps continue |
| Yahoo Finance chart API | indices, ETF proxy, USD/INR | none | per-benchmark error recorded in the job log |
| GNews API / Google News RSS | macro headlines | optional key | automatic fallback to RSS |
| Google Gemini Flash | weekly report text | `GEMINI_API_KEY` | up to 3 attempts with corrective feedback; failed job logged; UI shows the error |

## 5. Supabase tables

`funds`, `benchmarks`, `nav_history`, `benchmark_history`, `peer_groups`, `category_returns`, `category_index_history`, `market_snapshots`, `news_events`, `weekly_reports`, `report_fund_summaries`, `job_runs`. DDL with constraints and indexes: [`supabase/schema.sql`](../supabase/schema.sql). RLS is enabled on every table with no policies, so the anon key can read nothing. The server uses the service-role key, which is never exposed to the browser.

## 6. Scheduled automation

| Job | Cron (UTC) | Route | Idempotency |
|---|---|---|---|
| Daily data refresh | `0 18 * * 1-5` | `/api/cron/daily` | upserts on `(scheme_code,nav_date)`, `(benchmark_key,value_date)`, `(peer_group_key,as_of,period)`, `url` |
| Saturday report | `30 2 * * 6` | `/api/cron/weekly` | `weekly_reports.week_ending` unique; summaries replaced per report |

## 7. Gemini prompt contract

Input JSON: `report_for_week_ending`, `data_as_of`, `recommended_verdict`, `market[]` (index, week/month/YTD %), `funds[]` (returns, benchmark returns and gaps, category returns and gaps, signal), `news_this_week[]` (headline, date, what it may affect), `previous_weeks[]`, `definitions`.

Rules: use only the given numbers; exactly three sentences per fund (performance → yardstick comparison → market events, in correlation language); separate market-wide moves from fund-specific ones; no jargon; no advice; the verdict must be one of the three allowed strings, with a specific reason.

Output (responseSchema plus zod): `{ market_summary, funds:[{scheme_code, summary}], overall_verdict, overall_reason }`.
