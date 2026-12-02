# Kestrel Bay Inventory

**Live app:** https://kestrel-bay-inventory.vercel.app

A Monday-morning screen for Dana, VP Purchasing at Kestrel Bay Seafood. It answers the two questions from the kickoff call: **what will run out before a new order could get here**, and **what are we stuck with**. Any number can be clicked into to see where it came from.

![Monday overview](docs/overview.png)

## What I built and why

The kickoff call's playback was the spec: one screen, real lead times, open POs counted, only sellable stock and real demand, a way to see why, and a way to tell the app what it doesn't know. Dana goes back to Excel if something doesn't make sense in a minute, so every screen leads with a conclusion and keeps the math one click away.

The Monday screen is a to-do list: a date, the item, and one thing to do.

- **Runs out soon:** items that run short before a new order could arrive, soonest first. For example, lobster tails run out Nov 30: *Order at least 160 cases · buy ~80 cases elsewhere*, because nothing ordered today lands before Dec 7. "At least" is the amount that lasts to the end of the window (Dec 20). How long an order should last is Dana's call (containers, minimums, storage), so the item page shows what each extra week adds. Items that are only OK if an overdue PO arrives are in the same list with a **late order** tag, which Dana asked to see.
- **Stock to clear** (what we're stuck with): stock with under six months left (or that will be before it sells), expired stock, and long stock at Harbor, by the day the loss starts. For example, *~577 cases won't sell in time* for the 6 oz salmon, with 1,050 cases sitting at Harbor.
- **Side column:** find any item, call or email a vendor, and **Done**: what Dana already told the app.
- **Item page:** one sentence, the next steps in time order, a chart, and every lot, sale, booked order and PO behind it under *Show the math*.
- **"I've handled this":** records a phone order in cases or pounds (counted as on the way until the real PO shows up in BlueTide and replaces it), or "no order needed".

![Item page](docs/item-page.png)

## Key assumptions

**Given:** today is **Nov 16, 2026** (from Nammu), set once in `model/config.ts`.

**From Dana:** lead times are Vietnam 10–12 weeks, Chile 6, Canada 2, Alaska 4, Maine 3, with 2 extra weeks of stock for imports and 1 for the rest. The late Vietnam POs are still coming with no known date, so they aren't counted and get their own box. PO-260439 and PO-260445 are one order each. Transfers, $0 samples and the one-off cruise order aren't demand. QA hold, damaged, ZZ and discontinued items aren't stock we can sell or reorder. Expired stock of old ZZ items still sitting at Harbor is listed under Stock to clear, so it gets dumped.

**My own calls:**

- Vietnam uses **12 weeks**, the safe end of Dana's range.
- Returns are ignored: they don't reduce demand, and the product doesn't go back on the shelf.
- Each week ahead expects the higher of the last-8-weeks average and that same week last year, so holiday peaks aren't averaged away. Weeks with booked orders plan for whichever is bigger. The same forecast decides how much will expire before it sells.
- A PO arrives at its order date + real lead time. BlueTide's expected date is only shown for comparison.
- The app looks ahead lead time plus extra weeks, or to the last booked order if that's later (150 cases of snow crab are booked just past its 3-week window).
- "Runs out soon" means stock goes below zero at any point in that window. A gap under one day of sales isn't put on the list.
- Each item stays in its own unit (cases, or pounds for catch weight), rounded to whole units before the math so the sums add up.
- Six-month line: expiry before May 16, 2027. Stock sells oldest-expiry first.
- Every screen counts in cases (or pounds) and dates, the way Dana does. No dollar figures: what each batch cost stays in BlueTide.

## Known limits

- Very slow sellers round to 0 a week, so they never show as running out.
- In the week-by-week view, stock that expires drops out by whole weeks, so a run-out date can be a few days off.
- A phone order older than 90 days can't be entered: by then it should be in BlueTide.

## Out of scope

Fresh product, Marco's requests (pricing, routes, emails), login, automatic imports, Harbor storage cost (no pallet rate in the data), container or minimum-order rounding, and writing back to BlueTide, which stays the source of truth.

## What I'd do next

1. Load BlueTide's nightly export automatically instead of a one-time CSV load.
2. Add login through what Kestrel Bay already uses (Microsoft or Google).
3. Round suggested orders to containers and vendor minimums.
4. Line up Lent and Easter by date, since they move each year.
5. Show Harbor cost in dollars once we know the pallet rate.
6. Then Marco's turn: a quick "do we have it, and what does it cost" lookup. The price list needs cleaning first (overlapping dates, fuel surcharge mixed in).

## How I used AI

I worked as the product owner and used Claude Code as my engineer and analyst. First I used it to understand the whole picture: what the kickoff call was really asking for, what was messy in the exports, and the options for each decision with their trade-offs. The product and design decisions were mine: what counts as stock and as demand, how the Monday screen and item page work, and what Dana sees and in what words. Claude wrote most of the code to put those decisions into practice. To check the work, I kept a log of every decision and why I made it, ran the tests, and walked through the app on a laptop and a phone the way Dana would. I also had separate AI agents, with no part in the design, walk through it as a first-time user and recalculate every number on every page from the raw CSVs. When something didn't add up, I asked why, and we fixed it.

## How it works

Next.js 16 (React, TypeScript), PostgreSQL on Neon, Tailwind CSS and Vitest, deployed on Vercel.

![Architecture: the browser talks to the Next.js app on Vercel; controllers run the math and hand it to views; all SQL goes through model/db.ts to Neon Postgres, loaded once from the BlueTide CSVs](docs/architecture.svg)

The folders follow MVC:

```
app/      Controllers: load data, run the math, hand it to a view (Next.js needs this folder name)
views/    The screens
model/    config.ts (every rule number), calc.ts (all the math), db.ts (the app's SQL)
db/       schema.sql
scripts/  import.mts (loads the CSVs once), report.mts (prints the Monday numbers)
```

All the math runs on the server. The database keeps every row from the exports and only fixes formats; the rules live in code, so changing one is a config change, not a re-import. Writes go through Server Actions to one table, `handled`.

## Run it locally

Needs Node 22 and a Postgres database (a free Neon project works).

```bash
npm install
cp .env.example .env.local     # paste your connection string into DATABASE_URL
npm run import                 # creates the tables and loads kestrel-bay/data/*.csv
npm run dev                    # http://localhost:3000
npm test                       # 24 calculation tests
```

To change a rule (lead time, extra weeks, today's date), edit `model/config.ts`; `npm run report` prints the Monday numbers. Nammu's source materials are in `kestrel-bay/` unchanged.
