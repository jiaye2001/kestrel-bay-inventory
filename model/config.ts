// Every number the rules depend on lives here (decisions D9, D13, D14, D17, D38).
// Change a rule by changing one line, not by re-importing data.

// "Today" for all date logic. Never the system clock (D13).
export const TODAY = "2026-11-16";

// Real lead times and extra stock, from Dana (kickoff call + her email reply).
// BlueTide's own lead times are wrong (Vietnam says 56 days, Chile is blank),
// so they are only shown for comparison.
export const VENDORS: Record<
  string,
  { name: string; region: string; leadWeeks: number; extraWeeks: number }
> = {
  BXE: { name: "Bien Xanh", region: "Vietnam", leadWeeks: 12, extraWeeks: 2 },
  AFS: { name: "Austral Frío", region: "Chile", leadWeeks: 6, extraWeeks: 2 },
  MNP: {
    name: "Maritime Northern Pack",
    region: "Canada",
    leadWeeks: 2,
    extraWeeks: 1,
  },
  ASP: {
    name: "Aleutian Shore",
    region: "Alaska",
    leadWeeks: 4,
    extraWeeks: 1,
  },
  DLC: {
    name: "Downeast Lobster",
    region: "Maine",
    leadWeeks: 3,
    extraWeeks: 1,
  },
};

// Stock in these locations can be sold. QA-HOLD and DAMAGED can't (D9 ①).
export const SELLABLE_LOCATIONS = ["NB", "PVD", "HCS"];
export const LOCATION_NAMES: Record<string, string> = {
  NB: "New Bedford",
  PVD: "Providence",
  HCS: "Harbor",
  "QA-HOLD": "QA hold",
  DAMAGED: "Damaged",
};
export const HARBOR = "HCS";

// Item status values that mean "still active". Anything else, or a ZZ- code, is dead (D9).
export const ACTIVE_STATUSES = ["Active", "active", "A", ""];
export const DEAD_CODE_PREFIX = "ZZ-";

// Demand (D38): each week ahead expects the higher of the last N weeks' average
// and that same week last year.
export const RECENT_WEEKS = 8;

// Nobody buys frozen with less than this many months left (D17).
export const SIX_MONTH_LINE_MONTHS = 6;

// Harbor (D14): flag stock at Harbor when weeks of cover exceed the
// coverage window (lead + extra) by more than this.
export const HARBOR_EXTRA_WEEKS = 4;

// "No order needed" moves an item to Done for this many days (D34, D55).
export const HANDLED_DAYS = 7;

// The handled form asks "is that right?" when a phone order is more than this many
// weeks of sales (likely an extra zero).
export const BIG_ORDER_WEEKS = 26;

// The longest forecast we make: a year, because that's as far back as last year's
// sales go. Past it, the item page says "more than a year of sales".
export const MAX_FORECAST_WEEKS = 52;

// "Order at least N" only lasts to the end of the planning window. To help Dana order for
// longer, the app lists this many forecast weeks right after it (D118).
export const AFTER_PLAN_WEEKS = 4;

// A BlueTide PO placed this many days after a phone order replaces it (D12 auto-match).
export const AUTO_MATCH_DAYS = 10;

// The handled form takes phone orders from the last 90 days only. Anything older
// is already in BlueTide, and an old typo date would make a fake "on the way" (D116).
export const MAX_PHONE_ORDER_AGE_DAYS = 90;

// Customers whose orders aren't real demand (D9): transfers between buildings, the cruise one-off.
export const NOT_DEMAND_CUSTOMER_TYPES = ["INTERNAL", "CRUISE"];

// Monday to-do list (D55): a gap smaller than this many days of sales isn't mentioned on the to-do list (LOB-MEAT: ~1 case).
// The item page still shows it.
export const HIDE_GAP_UNDER_DAYS = 1;
