# FUNDWISE: Walkthrough video script (≤3 minutes)

Every screen, button and claim below was checked against the live app at **https://fundwise-three.vercel.app**. Nothing here describes a feature that isn't there.

**Numbers:** the figures quoted are from NAVs dated **4 Dec 2026**. They stay valid until the next daily refresh (Mon–Fri, 11:30 PM IST). If you record later, **read whatever is on screen** instead.

**Pace:** about 150 words a minute. Each scene's lines are sized to its time slot, so don't add extra commentary.

---

## Before you hit record

1. **Browser:** one clean Chrome window, zoom 100%, bookmarks bar hidden, only two tabs:
   - Tab 1: `https://fundwise-three.vercel.app`
   - Tab 2: `https://fundwise-three.vercel.app/components-map.html`
2. **Recorder:** Loom, 1080p, mic on, Do Not Disturb on.
3. **Warm up:** click through every page once so nothing loads slowly on camera.
4. **Rehearse the add-fund step once off camera**, then remove that fund again.
5. **Don't press** *Refresh data* or *Generate this week's report* on camera. They're slow and rate-limited.

---

## Scene 1: Hook · Landing `/` · 0:00–0:20

**On screen:** top of the landing page, cursor resting on the hero card.

> "This is FUNDWISE, a mutual fund tracker for Meera, who has five SIPs and wants to understand them without jargon. It tracks every fund's NAV from AMFI data, compares each one with its benchmark and its category, and Gemini writes her a plain-English weekly report. No login needed."

**Click:** **Open dashboard**.

---

## Scene 2: Overview · `/dashboard` · 0:20–0:50

**On screen:** scroll slowly from the return cards → **This week's verdict** → the **Your funds** table.

> "Her portfolio is up 0.25% this week, 1.56% this month and 5.39% this year. Every number is calculated in code from real NAVs. The verdict, No action needed, comes from a fixed rule: how many funds are behind their yardstick. And here's each fund against its benchmark, in percentage points."

**Click:** **My funds** in the sidebar.

---

## Scene 3: Add and remove a fund · `/funds` · 0:50–1:30

**On screen:** scroll down to **Add a fund**.

**Do:** type `122639` in **Scheme code** → click **Validate**.

> "Adding a fund needs no code, just a scheme code. It validates it against AMFI and automatically picks a benchmark, the Nifty 500, and a peer group."

**Click:** **Add to my portfolio**. Keep talking while it shows *"Adding & loading data…"*.

> "It's now loading the full NAV history, benchmark and category data."

**Do:** when it succeeds, scroll up to the new sixth card → click its **trash icon** → **OK**.

> "Removing is one click, and the stored history is kept."

**Click:** the **HDFC Mid Cap Fund** card name.

---

## Scene 4: One fund, explained · `/funds/118989` · 1:30–2:00

**On screen:** the **In plain language** box, then scroll to **Returns, calculated and traceable**.

> "Each fund gets a plain-language explanation. This week it fell 0.18% while its index rose, so it flags the dip as fund-specific. And every return is traceable: this column shows exactly which NAV dates were used."

**Click:** **Reports** in the sidebar, then open the report for **week ending 5 Dec 2026**.

---

## Scene 5: The AI report · `/reports/2026-12-05` · 2:00–2:40

**On screen:** scroll through a couple of fund paragraphs → **Overall assessment** → click **See the exact data sent to Gemini**.

> "Every Saturday, Gemini writes three sentences per fund and an overall verdict with a reason. The key design choice: Gemini never calculates anything. This is the exact data it received. All the numbers are computed in code first, and Gemini only puts them into words. Every report is stored in Supabase to track trends week by week."

**Switch to Tab 2** (components map).

---

## Scene 6: Architecture and close · `/components-map.html` · 2:40–3:00

**On screen:** scroll slowly down the components map.

> "Under the hood: Next.js on Vercel, public data from AMFI and Yahoo Finance, Supabase for storage, and scheduled jobs that refresh daily and report every Saturday. That's FUNDWISE: accurate numbers and a report Meera can actually understand. Thanks for watching."

**Stop recording.**

---

## Cut list, if you run over 3:00

1. Drop the "It's now loading…" line in Scene 3 and trim the wait in editing.
2. In Scene 4, skip the traceable-returns table.
3. In Scene 6, cut the components map to 10 seconds.

## After recording

- [ ] Trim the start and end.
- [ ] Open `/funds` and confirm only the original **5 funds** are listed.
- [ ] Set the video to **Anyone with the link can view** and test the link in a private window.
- [ ] Paste the link into the form's **Walkthrough Video Link** field.
