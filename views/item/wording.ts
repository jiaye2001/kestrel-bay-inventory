// Small wording helpers the item page sections share.
import type { ItemResult } from "@/model/calc";
import { MAX_FORECAST_WEEKS, SIX_MONTH_LINE_MONTHS } from "@/model/config";
import { day } from "@/views/shared/format";

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export const SIX_MONTHS = `${SIX_MONTH_LINE_MONTHS} months`; // "6 months"

// The first week (index into lostWeeks) covered by the order Dana places today; past the
// end when there's nothing to order. The chart and the week table grey out from here.
export function firstCoveredWeek(r: ItemResult): number {
  return (r.plan?.orderAtLeast ?? 0) > 0 && r.plan
    ? r.plan.arrivalWeek
    : r.lostWeeks.length;
}

// "Dec 6" for one day, "Nov 30 – Dec 6" for a stretch.
export const shortRange = (from: string, to: string) =>
  from >= to ? day(from) : `${day(from)} – ${day(to)}`;
// "1 case", "2 cases"; pounds stay "lb".
export const unitFor = (n: number, unit: string) =>
  Math.round(n) === 1 && unit === "cases" ? "case" : unit;

// "about 36 weeks of sales" (or "more than a year of sales")
export function coverText(r: ItemResult): string {
  const weeks =
    r.demand.weekly > 0 ? Math.round(r.onHand / r.demand.weekly) : null;
  if (weeks === null || weeks > MAX_FORECAST_WEEKS)
    return "more than a year of sales";
  return `about ${weeks} ${weeks === 1 ? "week" : "weeks"} of sales`;
}
