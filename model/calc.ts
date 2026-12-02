// All of the app's math. Plain data in, plain numbers out: no database, no clock.
// Each rule is one small function, named after what it does, with the decision
// number it comes from (see the decision log). The rules live in the topic files below
// (dates, units, stock, demand, incoming, weeks, stuck); this file puts one item together
// and re-exports them all, so the rest of the app imports from "@/model/calc".
import {
  AFTER_PLAN_WEEKS,
  HANDLED_DAYS,
  HARBOR,
  HARBOR_EXTRA_WEEKS,
  HIDE_GAP_UNDER_DAYS,
  LOCATION_NAMES,
  MAX_FORECAST_WEEKS,
  RECENT_WEEKS,
  VENDORS,
} from "./config";
import type { Item, Handled, Data } from "./types";
import { addDays, daysBetween } from "./dates";
import { isFrozen, isDead, unitName } from "./units";
import { type Stock, stockFor } from "./stock";
import {
  type Demand,
  weeklyDemand,
  type BookedLine,
  bookedOrders,
} from "./demand";
import { type Incoming, type PhoneMatch, incomingFor } from "./incoming";
import {
  type Week,
  projectWeeks,
  runOutDate,
  shortBy,
  type OrderPlan,
  orderPlan,
} from "./weeks";
import {
  type StuckLots,
  stuckLots,
  type ExpiresUnsold,
  expiresUnsold,
  salesUntil,
} from "./stuck";

// Named re-exports, not "export *": a script run with tsx loads this file as CommonJS,
// where Node can't see names behind "export *" (D180).
export type * from "./types";
export { addDays, daysBetween, addMonths } from "./dates";
export {
  isFrozen,
  isDead,
  parsePackSize,
  toSellUnits,
  unitName,
} from "./units";
export { type StockLot, type Stock, latestSnapshot, stockFor } from "./stock";
export {
  type Demand,
  type BookedLine,
  isRealSale,
  weeklyDemand,
  bookedOrders,
} from "./demand";
export { type Incoming, type PhoneMatch, incomingFor } from "./incoming";
export {
  type Week,
  type OrderPlan,
  projectWeeks,
  runOutDate,
  shortBy,
  orderPlan,
} from "./weeks";
export {
  type StuckLots,
  type ExpiresUnsold,
  salesUntil,
  stuckLots,
  expiresUnsold,
} from "./stuck";

// ---------- Putting it together for one item ----------

export type Status = "order" | "late" | "stuck" | "ok";

export type ItemResult = {
  item: Item;
  vendorName: string; // "Bien Xanh"
  vendorRegion: string; // "Vietnam": what Dana calls the vendor (D23)
  vendorLabel: string; // "Bien Xanh (Vietnam)"
  unit: string;
  dead: boolean;
  leadWeeks: number | null;
  extraWeeks: number | null;
  coverWeeks: number | null;
  stock: Stock;
  onHand: number;
  demand: Demand;
  booked: BookedLine[];
  incoming: Incoming[];
  matches: PhoneMatch[];
  weeks: Week[]; // not counting late orders; shortages carry forward (decides the status)
  lostWeeks: Week[]; // same, but a missed week is gone: what the item page shows (D39)
  runsOut: string | null;
  earliestArrival: string | null;
  shortBy: number; // biggest gap in the window (decides "Runs out soon", D32)
  plan: OrderPlan | null; // what a new order can and can't fix (D39)
  // The weeks right after the planning window: what each extra week of an order adds (D118).
  afterPlan: { from: string; weeks: number[] } | null;
  status: Status; // where it shows on the Monday screen
  stuck: StuckLots;
  stuckValue: number;
  expiresUnsold: ExpiresUnsold;
  // Expected sales from today up to each sellable lot's expiry date, oldest first: the
  // numbers behind each lot's "N sell" in the lot chart (D182).
  salesByExpiry: { date: string; qty: number }[];
  harborTooLong: { weeksOfCover: number | null } | null; // null weeks = stopped selling
  handledNote: Handled | null; // active "No order needed" note (7 days)
  handled: boolean; // Dana told the app something: a phone order or "No order needed" (D34)
  flags: string[];
};

export function calcItem(item: Item, data: Data, today: string): ItemResult {
  const vendor = item.vendorCode ? VENDORS[item.vendorCode] : undefined;
  const dead = isDead(item);
  const stock = stockFor(item, data.lots, today);
  const onHand = stock.sellable.reduce((t, l) => t + l.qty, 0);
  const flags = [...stock.flags];
  // What we need on hand: lead time plus extra weeks (D9). Harbor compares against this (D14).
  const coverWeeks = vendor ? vendor.leadWeeks + vendor.extraWeeks : null;
  const booked = bookedOrders(item, data.sales, data.customers);
  // How far we look ahead (D72): that, or to the last booked order, whichever is later.
  // Booked orders are certain demand, so one that ships just past the window still counts
  // (CRAB-SNW5: 150 cases booked for Dec 8 and 10, window ends Dec 6).
  const lastBooked = booked
    .map((b) => b.shipDate)
    .filter((d) => d >= today)
    .at(-1);
  const planWeeks =
    coverWeeks === null
      ? null
      : Math.max(
          coverWeeks,
          lastBooked ? Math.floor(daysBetween(today, lastBooked) / 7) + 1 : 0,
        );

  // Items with no known lead time (old vendor) still get sales numbers, over the recent window.
  const demand = weeklyDemand(
    item,
    data.sales,
    data.customers,
    planWeeks ?? RECENT_WEEKS,
    today,
  );
  const {
    incoming,
    matches,
    flags: poFlags,
  } = vendor
    ? incomingFor(item, data.pos, data.handled, vendor.leadWeeks, today)
    : { incoming: [], matches: [], flags: [] };
  flags.push(...poFlags);

  const weekly = demand.weekly;
  const onTime = incoming
    .filter((i) => !i.late)
    .map((i) => ({ qty: i.qty, date: i.estimate }));
  const late = incoming
    .filter((i) => i.late)
    .map((i) => ({ qty: i.qty, date: today })); // as if here now
  const weeks = planWeeks
    ? projectWeeks(
        stock.sellable,
        onTime,
        demand.byWeek,
        booked,
        planWeeks,
        today,
      )
    : [];
  const withLate = planWeeks
    ? projectWeeks(
        stock.sellable,
        [...onTime, ...late],
        demand.byWeek,
        booked,
        planWeeks,
        today,
      )
    : [];

  const lost = planWeeks
    ? projectWeeks(
        stock.sellable,
        onTime,
        demand.byWeek,
        booked,
        planWeeks,
        today,
        true,
      )
    : [];
  // Whole units, like every number on screen: a 0.2-case gap isn't a shortage (D30, D116).
  const short = Math.round(shortBy(weeks));
  const shortWithLate = Math.round(shortBy(withLate));
  const canOrder = !dead && !!vendor && !demand.stopped;
  const needsOrder = canOrder && short > 0 && shortWithLate > 0;
  const dependsOnLate = canOrder && short > 0 && shortWithLate === 0;

  // Expiry uses the same week-by-week forecast as everything else (D73), reaching as far as
  // the last lot's expiry (up to MAX_FORECAST_WEEKS).
  const lastExpiry = stock.sellable
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);
  const horizon = lastExpiry
    ? Math.min(
        MAX_FORECAST_WEEKS,
        Math.max(1, Math.ceil(daysBetween(today, lastExpiry) / 7) + 1),
      )
    : 1;
  const forecast = weeklyDemand(
    item,
    data.sales,
    data.customers,
    horizon,
    today,
  ).byWeek;
  const stuck = stuckLots(stock, forecast, today);
  const stuckValue =
    sum(stuck.underSix.map((l) => l.value)) +
    sum(stuck.soonUnderSix.map((l) => (l.value * l.unsold) / l.qty)) +
    sum(stuck.expired.map((l) => l.value));

  // Harbor (D14): stock at Harbor, and far more than we need, or it stopped selling.
  const atHarbor = stock.sellable.some((l) => l.location === HARBOR);
  const weeksOfCover = weekly > 0 ? Math.round(onHand / weekly) : null; // null = not selling at all
  const tooMuch =
    weeksOfCover !== null &&
    coverWeeks !== null &&
    weeksOfCover > coverWeeks + HARBOR_EXTRA_WEEKS;
  const harborTooLong =
    atHarbor && (demand.stopped || tooMuch) ? { weeksOfCover } : null;

  const handledNote =
    data.handled.find(
      (h) =>
        h.itemCode === item.code &&
        h.kind === "know" &&
        daysBetween(h.handledOn, today) < HANDLED_DAYS,
    ) ?? null;

  const isStuck = stuckValue > 0 || harborTooLong !== null;
  // Handling an item doesn't change its status; the screen moves it to Done (D34, D55).
  const status: Status = needsOrder
    ? "order"
    : dependsOnLate
      ? "late"
      : isStuck
        ? "stuck"
        : "ok";
  const handled =
    handledNote !== null ||
    incoming.some((i) => i.source === "phone") ||
    matches.length > 0;

  return {
    item,
    vendorName: vendor
      ? vendor.name
      : item.vendorCode === "OCN"
        ? "OCN"
        : "None",
    vendorRegion: vendor ? vendor.region : "Old vendor",
    vendorLabel: vendor
      ? `${vendor.name} (${vendor.region})`
      : item.vendorCode === "OCN"
        ? "OCN (old vendor)"
        : "None",
    unit: unitName(item),
    dead,
    leadWeeks: vendor?.leadWeeks ?? null,
    extraWeeks: vendor?.extraWeeks ?? null,
    coverWeeks,
    stock,
    onHand,
    demand,
    booked,
    incoming,
    matches,
    weeks,
    lostWeeks: lost,
    runsOut: runOutDate(weeks),
    earliestArrival: vendor ? addDays(today, 7 * vendor.leadWeeks) : null,
    shortBy: short,
    plan: vendor && lost.length ? orderPlan(lost, vendor.leadWeeks) : null,
    afterPlan: afterPlanFor(item, data, lost.length, today),
    status,
    stuck,
    stuckValue: Math.round(stuckValue),
    expiresUnsold: expiresUnsold(stock, forecast, today),
    salesByExpiry: [
      ...new Set(
        stock.sellable
          .map((l) => l.expiryDate)
          .filter((d): d is string => !!d && d >= today),
      ),
    ]
      .sort()
      .map((date) => ({
        date,
        qty: Math.round(salesUntil(forecast, today, date)),
      })),
    harborTooLong,
    handledNote,
    handled,
    flags,
  };
}

// Every frozen item (fresh is out of scope, D1).
export function calcAll(data: Data, today: string): ItemResult[] {
  return data.items.filter(isFrozen).map((item) => calcItem(item, data, today));
}

export const locationName = (code: string) => LOCATION_NAMES[code] ?? code;

function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}

// The forecast for the AFTER_PLAN_WEEKS weeks after the planning window (same rule as
// every other week, D38): "to last longer, the weeks after add 102, 39, 39, 39" (D118).
export function afterPlanFor(
  item: Item,
  data: Data,
  planWeeks: number,
  today: string,
): ItemResult["afterPlan"] {
  if (planWeeks === 0) return null;
  const all = weeklyDemand(
    item,
    data.sales,
    data.customers,
    planWeeks + AFTER_PLAN_WEEKS,
    today,
  ).byWeek;
  const weeks = all.slice(planWeeks, planWeeks + AFTER_PLAN_WEEKS);
  if (weeks.length === 0) return null;
  // The weeks themselves, not an average: crab's 102, 39, 39, 39 averages to a
  // misleading 55 (D118).
  return { from: addDays(today, 7 * planWeeks), weeks };
}

// When an item runs short, what ends the gap: an order already on its way that lands before
// anything ordered today could (SHR-1620: PO-260443 on Jan 25), or else today's order (D53).
export function gapFor(r: ItemResult): {
  gapEnds: string;
  coveredBy: { ref: string; qty: number; lands: string } | null;
  worthMentioning: boolean; // big enough to put on the Monday to-do list (D55)
} {
  const next = r.incoming
    .filter(
      (i) =>
        !i.late &&
        r.runsOut &&
        i.estimate > r.runsOut &&
        r.earliestArrival &&
        i.estimate < r.earliestArrival,
    )
    .sort((a, b) => a.estimate.localeCompare(b.estimate))[0];
  const coveredBy = next
    ? {
        ref: next.source === "phone" ? "the phone order" : next.ref,
        qty: Math.round(next.qty),
        lands: next.estimate,
      }
    : null;
  const missed = r.plan?.missedBefore ?? 0;
  return {
    gapEnds: coveredBy?.lands ?? r.earliestArrival ?? r.runsOut ?? "",
    coveredBy,
    // A gap under a day of sales isn't worth a line (LOB-MEAT: ~1 case).
    worthMentioning:
      missed > 0 && missed >= (r.demand.weekly / 7) * HIDE_GAP_UNDER_DAYS,
  };
}
