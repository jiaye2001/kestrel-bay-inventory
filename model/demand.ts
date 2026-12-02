// Demand: which sales count, the weekly forecast and booked (open) orders.
import { NOT_DEMAND_CUSTOMER_TYPES, RECENT_WEEKS } from "./config";
import type { Item, Sale, Customer } from "./types";
import { addDays, addMonths } from "./dates";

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
      qty: Math.round(s.qty), // whole units, so the list adds up to the week's total (D30, D176)
    }))
    .sort((a, b) => a.shipDate.localeCompare(b.shipDate));
}
