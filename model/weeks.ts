// Week by week: the stock projection, the run-out date and the order plan.
import { addDays } from "./dates";
import type { StockLot } from "./stock";
import type { BookedLine } from "./demand";

// ---------- Week by week (D11, D17 "drops out on its expiry date", D32, D39) ----------

export type Week = {
  start: string;
  startStock: number; // after this week's arrivals, before sales
  usual: number;
  booked: number;
  planned: number; // the bigger of usual sales and booked orders
  arriving: number;
  expiring: number; // unsold stock lost to its expiry date this week
  missed: number; // demand we couldn't meet this week
  endStock: number; // negative = short (in lost-sales mode it never goes below 0)
};

// Stock is sold oldest-expiry first. Arrivals are added at the start of their week,
// and a lot is dropped at the start of the week it expires in.
export function projectWeeks(
  sellable: StockLot[],
  arrivals: { qty: number; date: string }[],
  weekly: number | number[], // one number for every week, or one per week (D38)
  booked: BookedLine[],
  coverWeeks: number,
  today: string,
  lostSales = false, // true: a week we can't sell is gone, not carried forward (D39)
): Week[] {
  const lots = sellable.map((l) => ({
    qty: l.qty,
    expiry: l.expiryDate ?? "9999-12-31",
  }));
  let short = 0; // demand we couldn't meet so far (stays negative in endStock)
  const weeks: Week[] = [];
  for (let w = 0; w < coverWeeks; w++) {
    const start = addDays(today, 7 * w);
    const end = addDays(start, 7);
    const arriving = arrivals
      .filter((a) => (w === 0 ? a.date < end : a.date >= start && a.date < end))
      .reduce((t, a) => t + a.qty, 0);
    if (arriving) lots.push({ qty: arriving, expiry: "9999-12-31" });
    lots.sort((a, b) => a.expiry.localeCompare(b.expiry));

    // A lot that expires during this week is dropped at the start of it (cautious: D17 C).
    let expiring = 0;
    for (const lot of lots) {
      if (lot.expiry < end && lot.qty > 0) {
        expiring += lot.qty;
        lot.qty = 0;
      }
    }

    const bookedQty = booked
      .filter((b) =>
        w === 0 ? b.shipDate < end : b.shipDate >= start && b.shipDate < end,
      )
      .reduce((t, b) => t + b.qty, 0);
    const usual = Array.isArray(weekly)
      ? (weekly[w] ?? weekly.at(-1) ?? 0)
      : weekly;
    const planned = Math.max(usual, bookedQty);
    const startStock = lots.reduce((t, l) => t + l.qty, 0) - short;

    let need = planned;
    for (const lot of lots) {
      const take = Math.min(lot.qty, need);
      lot.qty -= take;
      need -= take;
      if (need === 0) break;
    }
    if (!lostSales) short += need;

    const left = lots.reduce((t, l) => t + l.qty, 0);
    weeks.push({
      start,
      startStock,
      usual,
      booked: bookedQty,
      planned,
      arriving,
      expiring,
      missed: need,
      endStock: left - short,
    });
  }
  return weeks;
}

// First day stock hits zero, estimated inside the week it happens. null = lasts the whole window.
export function runOutDate(weeks: Week[]): string | null {
  const week = weeks.find((w) => w.endStock < 0);
  if (!week) return null;
  const days =
    week.planned > 0
      ? Math.floor((7 * Math.max(week.startStock, 0)) / week.planned)
      : 0;
  return addDays(week.start, Math.min(days, 6));
}

// The biggest gap at any point in the window, not just at the end. Stock can run out
// before a PO lands and then recover (SHR-1620: out around Christmas, PO arrives Jan 25).
export const shortBy = (weeks: Week[]) =>
  Math.max(0, ...weeks.map((w) => -w.endStock));

// What a new order can and can't fix (D39). Sales we miss before a new order could
// land are gone; a new order only helps from the day it lands. Run the weeks in
// lost-sales mode and split them at that day.
export type OrderPlan = {
  missedBefore: number; // sales we can't cover with a new order (it can't land in time)
  orderAtLeast: number; // the least to order today so we don't run out once it lands
  arrivalWeek: number; // index of the week a new order lands
  leftAtArrival: number; // stock still here when it lands
  salesBefore: number; // expected sales until it lands
  arrivingBefore: number; // other orders landing before it
  expiringBefore: number;
  salesAfter: number; // expected sales from then to the end of the window
  arrivingAfter: number; // other orders landing after it
  simple: boolean; // the math is just sales − left − arriving (no expiry, nothing left at the end)
};
export function orderPlan(lost: Week[], leadWeeks: number): OrderPlan {
  const before = lost.slice(0, leadWeeks);
  const after = lost.slice(leadWeeks);
  const total = (ws: Week[], f: (w: Week) => number) =>
    ws.reduce((t, w) => t + f(w), 0);
  const leftAtArrival = before.length
    ? Math.max(0, before[before.length - 1].endStock)
    : (lost[0]?.startStock ?? 0);
  return {
    missedBefore: Math.round(total(before, (w) => w.missed)),
    orderAtLeast: Math.round(total(after, (w) => w.missed)),
    arrivalWeek: leadWeeks,
    leftAtArrival: Math.round(leftAtArrival),
    salesBefore: Math.round(total(before, (w) => w.planned)),
    arrivingBefore: Math.round(total(before, (w) => w.arriving)),
    expiringBefore: Math.round(total(before, (w) => w.expiring)),
    salesAfter: Math.round(total(after, (w) => w.planned)),
    arrivingAfter: Math.round(total(after, (w) => w.arriving)),
    simple:
      total(after, (w) => w.expiring) === 0 &&
      (after.at(-1)?.endStock ?? 0) === 0,
  };
}
