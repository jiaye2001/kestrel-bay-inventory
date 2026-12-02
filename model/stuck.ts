// Stuck with: lots under the six-month line and stock that will expire unsold.
import { SIX_MONTH_LINE_MONTHS } from "./config";
import { daysBetween, addMonths } from "./dates";
import type { StockLot, Stock } from "./stock";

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
