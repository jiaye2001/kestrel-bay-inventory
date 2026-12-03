# Kestrel Bay Inventory

**Live app:** https://kestrel-bay-inventory.vercel.app

A Monday-morning screen for Dana, VP Purchasing at Kestrel Bay Seafood. It answers the two questions from the kickoff call: **what will run out before a new order could get here**, and **what is she stuck with**. Every number can be opened to see where it came from.

![Home](docs/overview.png)

## What I built and why

The kickoff call's final playback was the spec: one screen, real lead times, open POs counted, only sellable stock and real demand, a way to see why, and a way to tell the app what it doesn't know. Dana goes back to Excel if a screen doesn't make sense in about a minute, so each screen leads with the answer and keeps the math one click away. Everything is in cases (or pounds for catch-weight items) and dates, the units Dana plans in.

- **Home.** Two to-do cards, each row a date, the item and one action.
  - **Runs out soon:** items that run short before a new order could arrive, soonest first, e.g. *Lobster tail 5-6oz, Nov 30: Order at least 160 cases · also buy about 80 cases elsewhere for the gap*. Items covered only by an overdue PO stay in this list with a *late order* tag; a switch shows every late PO.
  - **Stock to clear:** stock inside the six-month expiry line, expired stock, and long stock at Harbor Cold Storage (each row shows how much is at Harbor).
  - A run-out calendar and an item search. Each card opens a full table; All items can be searched by code, name or vendor, and sorted by vendor.
- **Item page.** A one-line answer, the next steps, with the first card worded exactly like its Home row (e.g. *Today: Order at least 105 cases. Arrives Nov 30. Covers through Dec 13 (incl. 1 week extra stock).*), a weekly stock chart or a per-lot expiry chart that shows how many cases of each lot sell before it expires, and the math behind it, and folded sections: On hand (every lot), Sales, On order (every PO), and **Show the math**, one table with each week's last-year sales, forecast, booked orders, plan, arrivals, expiring stock, shortfall and stock left.
- **Mark as handled.** Dana can record a phone order (counted as on order until the real PO appears in BlueTide and replaces it) or note that she has dealt with an item without ordering. Handled items move to a *Done* group for 7 days.

![Item page](docs/item-page.png)

## Key assumptions

**Given by Nammu:** today is **Monday, Nov 16, 2026**, set once in `model/config.ts`.

**From Dana (kickoff call and email):** lead times Vietnam 10–12 weeks, Chile 6, Canada 2, Alaska 4, Maine 3; extra stock 2 weeks for imports, 1 week for Canada, Alaska and Maine. Late Vietnam POs are still coming with no known date, and she wants to see items that depend on them. PO-260439 and PO-260445 are each one order listed twice. Returns are a few cases a week and don't go back on the shelf.

**My own calls:**

- Vietnam uses 12 weeks, the safe end of Dana's range.
- **Stock:** latest snapshot only; New Bedford, Providence and Harbor are sellable; QA hold, damaged, negative lots and expired lots are not. Item codes are trimmed and uppercased, which merges three duplicate items.
- **Demand:** invoiced sales only, without transfers, $0 samples, credits and the one-off cruise order. Each week ahead expects the larger of the last-8-weeks average and the same week last year, so holiday peaks aren't averaged away. A week with no sales last year (likely a stockout) uses last year's average instead. Booked orders count when they are larger than the forecast, never on top of it. Items with no sales in 8 weeks are "not selling" and are never suggested for reorder.
- **On order:** a PO arrives at order date + real lead time; BlueTide's expected date is shown only for comparison. A PO past that date is late and not counted.
- **Planning window:** lead time + extra stock, extended to the last booked order if later.
- **Stuck:** stock sells oldest expiry first at the weekly forecast; what can't sell before expiry "will likely expire". Six-month line = expiry before May 16, 2027. Harbor stock is flagged when it covers more than 4 weeks beyond the window, or the item stopped selling.
- **No dollar figures.** Dana plans in cases, and every number on screen is one she already uses. The data has a unit cost per lot, so a dollar view is a small addition; Harbor's storage rate is not in the data at all.

## Data model and API

- **Database (Neon Postgres):** six tables loaded once from the BlueTide CSVs (`vendors`, `items`, `customers`, `inventory_lots`, `purchase_orders`, `sales_lines`). The import only fixes formats and keeps every row, so the rules live in code and changing one needs no re-import. The app writes to one table, `handled`, which a re-import never touches.
- **Server:** each page is a server component that loads the data, runs `model/calc.ts`, and passes plain rows to the view. All math runs on the server.
- **Writes:** three Server Actions in `app/actions.ts`: save a handled entry, remove one, and reject an automatic PO match ("not this one"). Inputs are validated on the server.

## Out of scope

Fresh product, Marco's requests (pricing lookups, routes, emails), login, automatic imports, writing back to BlueTide, and order sizes rounded to containers or vendor minimums (no such data).

## Known limits

- "Today" is fixed and data is loaded by hand (`npm run import`); a re-import replaces the BlueTide tables and keeps what Dana entered.
- No login: anyone with the link can add or remove handled entries.
- Matching the same calendar week last year is one week off at each end of Lent, which moves each year. It doesn't affect today's plan: groundfish only plans 3–5 weeks ahead.
- Extra stock extends how far ahead the app plans; it is not a minimum stock floor (PAN-0507 dips to 13 cases the week before its PO arrives).
- A phone order matches the first BlueTide PO for the same item within 10 days, without checking the quantity; "Not this one" undoes a wrong match.

## What I'd do next

1. Load BlueTide's nightly export automatically and use the real date.
2. Add login through what Kestrel Bay already uses (Microsoft or Google).
3. Show dollars at risk from each lot's cost, and Harbor cost once the pallet rate is known.
4. Let Dana enter a vendor's new date for a late PO.
5. Add a minimum stock floor and round orders to vendor minimums and containers.
6. Line up Lent and Easter by holiday, not by calendar week.
7. Then Marco: a quick "do we have it, and what does it cost" lookup, after cleaning the price list.

## How I used AI

I worked as the product owner and used Claude Code as my engineer and analyst. I used it to read the kickoff call and the exports, find the messy data, and lay out options with trade-offs for each decision. The decisions were mine: what counts as stock and as demand, what Dana sees, in what order and in what words. Claude drafted the questions to Dana; I cut them to five, removed the suggested answers and rewrote them in plain words. Claude wrote most of the code to implement those decisions, and I kept a decision log of every choice and why.

To check the work, I ran the tests and used the app on a laptop and a phone the way Dana would. I also had separate AI agents, with no part in the design, review it as Dana, as Marco, as a coworker covering for her, and as a UX designer. Another agent recalculated every number on every page from the raw CSVs without reading the code. Their findings were mostly wording that could be misread; each change went through me. An agent also reorganized the view code into smaller files, checked against a snapshot of every page so nothing on screen changed.

## How it works

Next.js 16 (React, TypeScript), PostgreSQL on Neon, Tailwind CSS and Vitest, deployed on Vercel.

![Architecture: the browser talks to the Next.js app on Vercel; controllers run the math and hand it to views; all SQL goes through model/db.ts to Neon Postgres, loaded once from the BlueTide CSVs](docs/architecture.svg)

The folders follow MVC:

```
app/      Controllers: load data, run the math, hand rows to a view; Server Actions
views/    The screens (see below)
model/    config.ts (every rule number), the math by topic (see below), db.ts (all SQL)
db/       schema.sql
scripts/  import.mts (loads the CSVs once), report.mts (prints the Monday numbers)
```

Inside `views/`, each page has a short shell file and one folder of parts, so a change is easy to find:

```
views/home.tsx            Home shell: which view is open, header, breadcrumb
views/item-page.tsx       Item page shell: puts the item sections in order
views/overview/           The two to-do cards, run-out calendar, Runs out soon / Late orders switch, find box
views/tables/             One file per full table (runs out, late, stuck, all items) and the shared Table
views/item/               One file per item-page part: summary, steps and story, charts, On hand, Sales,
                          On order, Show the math, the Mark as handled form
views/rows/               Turns calc results into rows and wording for each page
views/shared/             Formatting, tooltips, status tags, sorting, and wording used on several pages
```

The math in `model/` is split the same way, one file per rule, with `calc.ts` putting one item together:

```
model/stock.ts      Sellable stock and expired lots
model/demand.ts     Last 8 weeks, same week last year, booked orders
model/incoming.ts   Open POs, late POs, phone orders and their auto-match
model/weeks.ts      Week-by-week projection, run-out date, order at least
model/stuck.ts      What will expire, the six-month line
model/calc.ts       Puts one item together: status, plan, Harbor flag
```

## Run it locally

Needs Node 22 and a Postgres database (a free Neon project works).

```bash
npm install
cp .env.example .env.local     # paste the connection string into DATABASE_URL
npm run import                 # creates the tables, loads kestrel-bay/data/*.csv, saves a local copy
npm run dev                    # http://localhost:3000
npm test                       # 28 calculation tests
```

In development the app reads the imported tables from that local copy (`.local/`, not committed), so testing doesn't use the database's network allowance; the live site always reads Postgres, and what Dana enters is always read from Postgres. `npm run local-copy` refreshes it.

Every rule number (today's date, lead times, extra weeks, the 8-week window, the six-month line, the Harbor threshold, days a handled item stays in Done) is in `model/config.ts`. `npm run report` prints the Monday numbers. Nammu's source materials are in `kestrel-bay/` unchanged.
