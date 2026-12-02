// Sort orders used by more than one list, so the overview and the tables agree.
import type { StuckRow } from "@/views/rows/types";

// Soonest run-out first; no run-out date goes last (D21).
export const byRunsOut = (
  a: { runsOut: string | null },
  b: { runsOut: string | null },
) => (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999");

// Stock about to be lost comes first, by the day the loss starts; stock that already
// expired follows (D77).
export function bySoonestLoss(a: StuckRow, b: StuckRow) {
  const rank = (r: StuckRow) =>
    r.dateLabel === "loss from"
      ? r.expired > 0
        ? 0 // the loss already started (SAL-POR8: 60 expired), so it comes first (D122)
        : 1
      : r.dateLabel === "expired"
        ? 2
        : 3;
  return rank(a) - rank(b) || a.dateOn.localeCompare(b.dateOn);
}
