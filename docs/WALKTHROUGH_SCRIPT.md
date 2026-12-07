# FUNDWISE: Walkthrough video script

**Target length:** 6–8 minutes · **Record:** screen + voice (Loom, or OBS → unlisted YouTube) · **Share setting:** anyone with the link can view.

Before you start:

- Open **https://fundwise-three.vercel.app** in a clean browser window (no extensions bar, zoom 100%).
- Have a second tab ready with the GitHub repo and one with `/components-map.html`.
- Check `/settings` shows fresh data. If the last refresh is old, press **Refresh data** a few minutes before recording.
- The numbers on screen change every day. **Read the numbers you see**; don't memorise the ones in this script.

---

## 1. Intro (0:00 – 0:40) · Landing page `/`

**Show:** the landing page, scroll slowly through the hero.

**Say:**

> "Hi, I'm Ayush. This is FUNDWISE, a mutual fund tracker built for Meera, a 28-year-old with five SIPs who wants to understand her money without financial jargon.
> It does four things: it fetches every fund's NAV daily from AMFI data, calculates weekly, monthly and year-to-date returns in code, compares each fund with its benchmark and its category average, and every Saturday morning Gemini writes her a plain-language report with a clear verdict.
> There's no login. The links open for anyone, and the hero card is already showing her live portfolio numbers."

---

## 2. Overview dashboard (0:40 – 1:50) · `/dashboard`

**Show:** click into the app. Point at, in order: the 1W / 1M / YTD returns, the 6-month chart, the health score and verdict, best and weakest fund, the market snapshot, the fund table with sparklines.

**Say:**

> "This is the overview. At the top are week, month and year-to-date returns for the whole portfolio. Because Meera hasn't entered units, they're equal-weighted, and the page says so.
> Here's the verdict: currently *[read verdict]*. It's one of three: *No action needed*, *One fund worth watching*, or *Consider reviewing your allocation*. The verdict comes from a fixed rule in code based on how many funds are behind their yardstick, not from the AI.
> Best and weakest fund this week, a market snapshot, and every fund with a sparkline."

---

## 3. My funds + adding a fund (1:50 – 3:10) · `/funds`

**Show:** the five fund cards. Then, in **Add a fund**, type scheme code **`122639`** → validate → show the preview (name, category, suggested benchmark *Nifty 500 TRI*, peer group) → **Add**. Then **Remove** it again.

**Say:**

> "Her five funds: UTI Nifty 50 Index, HDFC Mid Cap, Nippon India Small Cap, HDFC Short Term debt, and Motilal Oswal S&P 500. Each card shows the scheme code, latest NAV with its date, the three returns, the gap to its yardstick, and a status.
> Adding a fund needs no code changes, just a scheme code. Let me add Parag Parikh Flexi Cap, 122639. It validates the code, shows the latest NAV, and automatically maps a benchmark, Nifty 500, and a peer group of flexi-cap funds. Add… and it's in.
> Removing is one click. It's a soft delete, so its history is kept."

---

## 4. Fund detail (3:10 – 4:00) · `/funds/118989` (HDFC Mid Cap)

**Show:** the plain-language explanation, switch the chart 1M → 6M → 1Y, scroll to the returns table showing the exact NAV dates.

**Say:**

> "Opening one fund. The top explains the gap in plain English, written by deterministic code, not AI.
> The chart compares the fund with its benchmark and its category average over different periods.
> And this table makes every number traceable: it shows exactly which two NAV dates were used. Weekends and holidays use the last published NAV, and if the data's too old, it shows a dash instead of guessing."

---

## 5. Benchmarks and market (4:00 – 4:50) · `/benchmarks`, then `/market`

**Show:** the fund / benchmark / category bars and the source-mapping table; then the market page's three indices and tagged news.

**Say:**

> "Benchmarks puts each fund side by side with its benchmark and category for every period, with the gap in percentage points. This table shows where every benchmark comes from. I'm honest about limits: these are price indices, the Smallcap 100 uses an ETF proxy, and the debt fund is compared with its category because CRISIL indices aren't free.
> The market page shows Nifty 50, Midcap 150 and Smallcap 100, plus the last week's macro news tagged by theme, and which of her funds each theme could affect."

---

## 6. The AI report (4:50 – 6:00) · `/reports`, then open the latest week

**Show:** the report list and multi-week trend chart; open the latest report; scroll to the three-sentence summaries, the verdict and reason; finally expand **the exact JSON sent to Gemini**.

**Say:**

> "Every Saturday at 8 AM a Vercel cron job refreshes everything and asks Gemini Flash to write the report. Each fund gets exactly three sentences, plus an overall verdict with a specific reason. This week: *[read verdict and reason]*.
> The key design choice is that Gemini never calculates anything. Here's the exact JSON it received: all the numbers were computed in code first. Gemini only turns them into words, its output is validated against a schema, and the three-sentence rule is checked.
> Every week is saved as a snapshot in Supabase, which powers this multi-week trend."

---

## 7. Onboarding and settings (6:00 – 6:40) · `/onboarding`, `/settings`

**Show:** the units / invested amount form (don't need to save), then settings: connection flags, data freshness, cron schedule, job history.

**Say:**

> "If Meera enters her units, the dashboard switches to real rupee values. We never assume amounts.
> Settings shows what's connected, how fresh the data is, the two cron schedules (daily after market close and Saturday morning), and a log of every job run with per-step results. Each step is isolated, so if one source fails the rest still update."

---

## 8. Architecture + code (6:40 – 7:40) · `/components-map.html`, then GitHub

**Show:** the components map diagram; then the GitHub repo: `src/lib/returns.ts`, `src/lib/gemini.ts`, `tests/`.

**Say:**

> "Here's the architecture. Next.js on Vercel, with pages, API routes and server modules. Data comes from MFAPI and AMFI for NAVs, Yahoo Finance for indices, and news from Google News. Everything is stored in Supabase with row-level security, and all API keys stay on the server. None reach the browser.
> In the code, `returns.ts` holds all the financial maths, and it's unit-tested. `gemini.ts` holds the prompt, the schema and the validation."

---

## 9. Close (7:40 – 8:00)

> "So that's FUNDWISE: daily NAVs, accurate returns, honest benchmark comparisons, and a plain-language Saturday report Meera can actually act on. Thanks for watching."

---

### Checklist after recording

- [ ] The video is set to **anyone with the link** (open it in a private window to check).
- [ ] The test fund (122639) was removed, so the live app shows the original five funds.
- [ ] The video link is pasted into the form's **Walkthrough Video Link** field.
