// All of the app's math. Plain data in, plain numbers out: no database, no clock.
// Each rule is one small function, named after what it does, with the decision
// number it comes from (see the decision log).
import {
  ACTIVE_STATUSES,
  AFTER_PLAN_WEEKS,
  AUTO_MATCH_DAYS,
  DEAD_CODE_PREFIX,
  HANDLED_DAYS,
  HARBOR,
  HARBOR_EXTRA_WEEKS,
  HIDE_GAP_UNDER_DAYS,
  LOCATION_NAMES,
  MAX_FORECAST_WEEKS,
  NOT_DEMAND_CUSTOMER_TYPES,
  RECENT_WEEKS,
  SELLABLE_LOCATIONS,
  SIX_MONTH_LINE_MONTHS,
  VENDORS,
} from "./config";

// ---------- Input rows (shapes of the database tables) ----------

export type Item = {
  code: string;
  description: string;
  category?: string | null; // as typed in BlueTide: "Shrimp", "SHRIMP", "shrimp"...
  storage: string | null;
  packSize: string | null;
  sellUom: string | null;
  vendorCode: string | null;
  status: string;
};
export type Lot = {
  snapshotDate: string;
  itemCode: string;
  location: string;
  lotNo: string | null;
  qty: number;
  uom: string;
  expiryDate: string | null;
  receivedDate?: string | null; // when it came in: how long it has sat at Harbor (D98)
  unitCost: number | null;
};
export type Po = {
  poNo: string;
  itemCode: string;
  orderDate: string;
  expectedDate: string | null;
  qtyOrdered: number;
  qtyReceived: number;
  uom: string;
  status: string;
};
export type Sale = {
  orderDate: string;
  shipDate: string | null;
  customerCode: string | null;
  customerName: string | null;
  itemCode: string;
  qty: number;
  unitPrice: number | null;
  status: string;
};
export type Customer = { code: string; type: string | null };
export type Handled = {
  id: number;
  itemCode: string;
  kind: "ordered" | "know";
  qty: number | null;
  orderDate: string | null;
  note: string;
  handledOn: string;
  rejectedPos: string[];
};
export type Data = {
  items: Item[];
  lots: Lot[];
  pos: Po[];
  sales: Sale[];
  customers: Customer[];
  handled: Handled[];
};

// ---------- Dates (ISO "YYYY-MM-DD", always UTC so there are no time zone surprises) ----------

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) /
      86_400_000,
  );
}
export function addMonths(iso: string, months: number): string {
  const d = new Date(iso + "T00:00:00Z");
  const day = d.getUTCDate();
  // Land on the same day of the target month, or its last day (Aug 31 − 6 months = Feb 28),
  // instead of rolling into the next month (D116).
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d.toISOString().slice(0, 10);
}

// ---------- Items and units (D9) ----------

export const isFrozen = (item: Item) => item.storage === "FROZEN";
export const isDead = (item: Pick<Item, "code" | "status">) =>
  item.code.startsWith(DEAD_CODE_PREFIX) ||
  !ACTIVE_STATUSES.includes(item.status);

// Free-text pack size -> pounds per case (D9 ⑤). null when it can't be read
// ("per lb", "catch wt", blank). Examples: "6x2.2lb" = 13.2, "10/2#" = 20, "5kg" = 11.02.
export function parsePackSize(text: string | null): number | null {
  if (!text) return null;
  const s = text.toLowerCase().replace(/\s+/g, "");
  const m = s.match(/^(?:(\d+(?:\.\d+)?)[x/])?(\d+(?:\.\d+)?)(lb|#|kg)/);
  if (!m) return null;
  const count = m[1] ? Number(m[1]) : 1;
  const size = Number(m[2]) * (m[3] === "kg" ? 2.20462 : 1);
  return Math.round(count * size * 100) / 100;
}

// A quantity in the item's own selling unit, or null if we can't convert.
export function toSellUnits(
  qty: number,
  uom: string,
  item: Item,
): number | null {
  if (!item.sellUom || uom === item.sellUom) return qty;
  const lbPerCase = parsePackSize(item.packSize);
  if (lbPerCase === null) return null;
  if (uom === "LB" && item.sellUom === "CS") return qty / lbPerCase;
  if (uom === "CS" && item.sellUom === "LB") return qty * lbPerCase;
  return null;
}

export const unitName = (item: Item) =>
  item.sellUom === "LB" ? "lb" : "cases";

// ---------- Stock on hand (D9 ①–④, D17) ----------

export type StockLot = {
  location: string;
  lotNo: string | null;
  qty: number; // in selling units
  expiryDate: string | null;
  receivedDate?: string | null;
  value: number; // what we paid, in dollars
  note?: string; // e.g. "received as 132 lb" (the lb per case is shown next to the total)
};
export type Stock = {
  sellable: StockLot[]; // counted
  expired: StockLot[]; // in a sellable location but past expiry: can't be sold
  notCounted: { location: string; qty: number }[]; // QA hold, damaged
  flags: string[]; // data problems shown on the item page
};

// "Dec 1, 2023", for the data notes on the item page (always UTC, like views/format.ts).
const usDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export function latestSnapshot(lots: Lot[]): string {
  return lots.reduce(
    (max, l) => (l.snapshotDate > max ? l.snapshotDate : max),
    "",
  );
}

export function stockFor(item: Item, lots: Lot[], today: string): Stock {
  const snapshot = latestSnapshot(lots);
  const stock: Stock = { sellable: [], expired: [], notCounted: [], flags: [] };
  for (const lot of lots) {
    if (lot.itemCode !== item.code || lot.snapshotDate !== snapshot) continue;
    if (lot.qty < 0) {
      stock.flags.push(
        `Lot ${lot.lotNo ?? "(no number)"} shows ${lot.qty} ${lot.uom} in BlueTide. Counted as 0.`,
      );
      continue;
    }
    if (lot.qty === 0) continue;
    const qty = toSellUnits(lot.qty, lot.uom, item);
    if (qty === null) {
      stock.flags.push(
        `Lot ${lot.lotNo} is in ${lot.uom} and pack size "${item.packSize}" can't be converted. Not counted.`,
      );
      continue;
    }
    if (!SELLABLE_LOCATIONS.includes(lot.location)) {
      stock.notCounted.push({ location: lot.location, qty });
      continue;
    }
    const entry: StockLot = {
      location: lot.location,
      lotNo: lot.lotNo,
      qty,
      expiryDate: lot.expiryDate,
      receivedDate: lot.receivedDate,
      value: lot.qty * (lot.unitCost ?? 0),
      note:
        lot.uom !== item.sellUom
          ? `received as ${lot.qty} ${lot.uom.toLowerCase()}` // the lb-per-case is shown next to the total
          : undefined,
    };
    if (lot.receivedDate && lot.expiryDate && lot.receivedDate > lot.expiryDate)
      stock.flags.push(
        `Lot ${lot.lotNo ?? "(no number)"} received ${usDate(lot.receivedDate)}, after its expiry date ${usDate(lot.expiryDate)} (per BlueTide).`,
      );
    if (lot.expiryDate && lot.expiryDate < today) stock.expired.push(entry);
    else stock.sellable.push(entry);
  }
  stock.sellable.sort((a, b) =>
    (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
  );
  return stock;
}

// ---------- Demand (D10, D15, D30, D38) ----------

// A real sale: invoiced, positive, not free, not a transfer or the cruise one-off.
export function isRealSale(
  sale: Sale,
  customerTypes: Map<string, string | null>,
): boolean {
  const type = customerTypes.get(sale.customerCode ?? "") ?? null;
  return (
    sale.status === "INVOICED" &&
    sale.qty > 0 && // returns (credit memos) are negative and left out (D15)
    (sale.unitPrice ?? 0) > 0 && // samples are $0
    !NOT_DEMAND_CUSTOMER_TYPES.includes(type ?? "")
  );
}

const saleDay = (s: Sale) => s.shipDate ?? s.orderDate; // stock leaves when it ships

export type Demand = {
  recentAvg: number; // last 8 weeks
  lastYearAvg: number; // same weeks last year, zero weeks skipped
  lastYearFrom: string;
  lastYearTo: string;
  lastYearByWeek: number[]; // what sold each of those weeks, shown so Dana can check byWeek (D160)
  weekly: number; // the higher of the two averages, rounded to a whole unit (D30)
  byWeek: number[]; // what we expect to sell each week ahead (D38), whole units
  stopped: boolean; // no real sales in the last 8 weeks
  lastSale: string | null;
};

export function weeklyDemand(
  item: Item,
  sales: Sale[],
  customers: Customer[],
  coverWeeks: number,
  today: string,
): Demand {
  const types = new Map(customers.map((c) => [c.code, c.type]));
  const real = sales.filter(
    (s) => s.itemCode === item.code && isRealSale(s, types),
  );

  const recentFrom = addDays(today, -7 * RECENT_WEEKS);
  const recentTotal = real
    .filter((s) => saleDay(s) >= recentFrom && saleDay(s) < today)
    .reduce((t, s) => t + s.qty, 0);
  const recentAvg = recentTotal / RECENT_WEEKS;

  // Same weeks last year: from one year before today, as many weeks as we need to cover.
  // Weeks with zero sales are skipped: they're stockouts, not low demand (SHR-1620 last December).
  const lastYearFrom = addMonths(today, -12);
  const weeks: number[] = [];
  for (let w = 0; w < coverWeeks; w++) {
    const from = addDays(lastYearFrom, 7 * w);
    const to = addDays(from, 7);
    weeks.push(
      real
        .filter((s) => saleDay(s) >= from && saleDay(s) < to)
        .reduce((t, s) => t + s.qty, 0),
    );
  }
  const used = weeks.filter((q) => q > 0);
  const lastYearAvg = used.length
    ? used.reduce((a, b) => a + b, 0) / used.length
    : 0;

  // Week by week (D38): the higher of the recent average and the SAME week last year,
  // so holiday weeks keep their peak instead of being averaged away (SHR-1620 sold
  // 115 cases the week before Christmas). A zero week last year was a stockout, so it
  // uses last year's average instead.
  const stopped = recentTotal === 0;
  const byWeek = weeks.map((q) =>
    stopped ? 0 : Math.round(Math.max(recentAvg, q > 0 ? q : lastYearAvg)),
  );

  const lastSale = real.reduce<string | null>(
    (max, s) => (!max || saleDay(s) > max ? saleDay(s) : max),
    null,
  );
  return {
    recentAvg,
    lastYearAvg,
    lastYearFrom,
    lastYearTo: addDays(lastYearFrom, 7 * coverWeeks - 1),
    lastYearByWeek: weeks.map((q) => Math.round(q)),
    weekly: stopped ? 0 : Math.round(Math.max(recentAvg, lastYearAvg)),
    byWeek,
    stopped,
    lastSale,
  };
}

// Booked but not shipped (Marco's open orders), by week from today (D11).
export type BookedLine = { shipDate: string; customer: string; qty: number };
export function bookedOrders(
  item: Item,
  sales: Sale[],
  customers: Customer[],
): BookedLine[] {
  const types = new Map(customers.map((c) => [c.code, c.type]));
  return sales
    .filter(
      (s) =>
        s.itemCode === item.code &&
        s.status === "OPEN" &&
        s.qty > 0 &&
        !NOT_DEMAND_CUSTOMER_TYPES.includes(
          types.get(s.customerCode ?? "") ?? "",
        ),
    )
    .map((s) => ({
      shipDate: saleDay(s),
      customer: s.customerName ?? s.customerCode ?? "",
      qty: s.qty,
    }))
    .sort((a, b) => a.shipDate.localeCompare(b.shipDate));
}

// ---------- What's coming (D9 ⑥, D12, D16, D29) ----------

export type Incoming = {
  source: "po" | "phone";
  ref: string; // PO number, or "Phone order"
  qty: number; // remaining, in selling units
  ordered: string;
  estimate: string; // order date + real lead time (BlueTide's date is NOT used)
  blueTideDue: string | null;
  late: boolean; // our estimate is today or earlier and it still isn't here
  handledId?: number;
  note?: string; // what Dana typed with a phone order
};
export type PhoneMatch = { handledId: number; po: string; poOrdered: string };

export function incomingFor(
  item: Item,
  pos: Po[],
  handled: Handled[],
  leadWeeks: number,
  today: string,
) {
  const incoming: Incoming[] = [];
  const flags: string[] = [];

  // Open POs, remaining = ordered − received. Lines that are exact copies count once (Dana).
  const seen = new Set<string>();
  for (const po of pos) {
    if (po.itemCode !== item.code || po.status !== "Open") continue;
    const key = [
      po.poNo,
      po.orderDate,
      po.expectedDate,
      po.qtyOrdered,
      po.qtyReceived,
      po.uom,
    ].join("|");
    if (seen.has(key)) {
      flags.push(`${po.poNo} is listed twice in BlueTide. Counted once.`);
      continue;
    }
    seen.add(key);
    const remaining = toSellUnits(po.qtyOrdered - po.qtyReceived, po.uom, item);
    if (remaining === null || remaining <= 0) continue;
    const estimate = addDays(po.orderDate, 7 * leadWeeks);
    incoming.push({
      source: "po",
      ref: po.poNo,
      qty: remaining,
      ordered: po.orderDate,
      estimate,
      blueTideDue: po.expectedDate,
      late: estimate <= today,
    });
  }

  // Phone orders Dana entered. A BlueTide PO (open or already received) for the same
  // item, placed 0–10 days after the phone order, means it's now in BlueTide: drop ours.
  const matches: PhoneMatch[] = [];
  const usedPos = new Set<string>(); // one BlueTide PO replaces at most one phone order
  for (const h of handled) {
    if (
      h.itemCode !== item.code ||
      h.kind !== "ordered" ||
      !h.qty ||
      !h.orderDate
    )
      continue;
    const match = pos.find(
      (po) =>
        po.itemCode === item.code &&
        po.status !== "Cancelled" &&
        !usedPos.has(po.poNo) &&
        !h.rejectedPos.includes(po.poNo) &&
        daysBetween(h.orderDate!, po.orderDate) >= 0 &&
        daysBetween(h.orderDate!, po.orderDate) <= AUTO_MATCH_DAYS,
    );
    if (match) {
      usedPos.add(match.poNo);
      matches.push({
        handledId: h.id,
        po: match.poNo,
        poOrdered: match.orderDate,
      });
      continue;
    }
    const estimate = addDays(h.orderDate, 7 * leadWeeks);
    incoming.push({
      source: "phone",
      ref: "Phone order",
      qty: h.qty,
      ordered: h.orderDate,
      estimate,
      blueTideDue: null,
      // Dana placed it herself, so it's never an unknown delay to chase (D116).
      late: false,
      handledId: h.id,
      note: h.note,
    });
  }
  return { incoming, matches, flags };
}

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

// ---------- Stuck with (D14, D17, D25) ----------

export type StuckLots = {
  underSix: StockLot[]; // under 6 months left now
  soonUnderSix: (StockLot & { unsold: number; crossesOn: string })[]; // will cross before it sells
  expired: StockLot[];
};

// Expected sales from today up to a date. A forecast list is read week by week (D38, D73),
// so a lot that sells through the holidays sells faster than a flat average would say.
// Past the end of the list, the last week's number carries on.
export function salesUntil(
  forecast: number | number[],
  today: string,
  date: string,
): number {
  const days = Math.max(0, daysBetween(today, date));
  if (typeof forecast === "number") return (forecast * days) / 7;
  const weekAt = (w: number) => forecast[w] ?? forecast.at(-1) ?? 0;
  let total = 0;
  const full = Math.floor(days / 7);
  for (let w = 0; w < full; w++) total += weekAt(w);
  return total + (weekAt(full) * (days % 7)) / 7;
}

// Walk lots oldest-first at the weekly pace: how much of each lot is still unsold
// on the day it crosses the six-month line?
export function stuckLots(
  stock: Stock,
  weekly: number | number[],
  today: string,
): StuckLots {
  const line = addMonths(today, SIX_MONTH_LINE_MONTHS);
  const result: StuckLots = {
    underSix: [],
    soonUnderSix: [],
    expired: stock.expired,
  };
  let soldBefore = 0; // qty of older lots that sell first
  for (const lot of stock.sellable) {
    if (lot.expiryDate && lot.expiryDate < line) {
      result.underSix.push(lot);
    } else if (lot.expiryDate) {
      const crossesOn = addMonths(lot.expiryDate, -SIX_MONTH_LINE_MONTHS);
      const canSell = salesUntil(weekly, today, crossesOn) - soldBefore;
      const unsold = Math.round(
        lot.qty - Math.min(lot.qty, Math.max(0, canSell)),
      );
      if (unsold > 0) result.soonUnderSix.push({ ...lot, unsold, crossesOn });
    }
    // An older lot only takes the sales before it expires; what it can't sell expires
    // and leaves the rest for the next lot, as in expiresUnsold (D116).
    soldBefore += lot.expiryDate
      ? Math.min(
          lot.qty,
          Math.max(0, salesUntil(weekly, today, lot.expiryDate) - soldBefore),
        )
      : lot.qty;
  }
  return result;
}

// How much will expire before it sells, at the week-by-week forecast, oldest lots first (D36, D73).
// This is the money Dana loses if she doesn't discount: SAL-POR6 has 36 weeks of
// stock but its lots expire Feb to Apr.
export type ExpiresUnsold = {
  qty: number;
  value: number;
  lots: { lotNo: string | null; location: string; unsold: number }[];
};
export function expiresUnsold(
  stock: Stock,
  weekly: number | number[],
  today: string,
): ExpiresUnsold {
  let soldBefore = 0;
  const result: ExpiresUnsold = { qty: 0, value: 0, lots: [] };
  for (const lot of stock.sellable) {
    if (!lot.expiryDate) {
      soldBefore += lot.qty;
      continue;
    }
    const canSell = Math.max(
      0,
      salesUntil(weekly, today, lot.expiryDate) - soldBefore,
    );
    const unsold = Math.round(Math.max(0, lot.qty - canSell));
    if (unsold > 0) {
      result.qty += unsold;
      result.value += (lot.value * unsold) / lot.qty;
      result.lots.push({ lotNo: lot.lotNo, location: lot.location, unsold });
    }
    soldBefore += Math.min(lot.qty, canSell);
  }
  result.value = Math.round(result.value);
  return result;
}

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
