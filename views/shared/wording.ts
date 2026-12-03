// Words used by more than one Monday list. Safe for the browser: no calculation code.
import type { LatePoRow } from "@/views/rows/types";

// The category name for old (ZZ / discontinued) items, listed last under their own heading.
export const OLD_ITEMS = "Old items";

// "Not at risk · 17 weeks of stock without it": the reason, so the claim can be checked
// (D176); "without it", as on the item page (D191, D197).
export const notAtRisk = (r: LatePoRow) =>
  r.weeksOfStock !== null
    ? `Not at risk · ${r.weeksOfStock} weeks of stock without it`
    : "Not at risk";
