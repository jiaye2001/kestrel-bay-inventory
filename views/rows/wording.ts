// The sentences every page says about an item (Monday lists, tables, item page), built
// from calc.ts results in one place so an item never says two different things (D70).
import { type ItemResult, addDays, gapFor } from "@/model/calc";
import { HANDLED_DAYS, HARBOR } from "@/model/config";
import { day, month, num } from "@/views/shared/format";
import { splitNote } from "./handled-note";

// Lots are told apart by where they are and their lot number.
export const lotKey = (l: { location: string; lotNo: string | null }) =>
  `${l.location}|${l.lotNo}`;

// The late PO an item waits on: the biggest one, if there are several.
export const biggestLatePo = (r: ItemResult) =>
  r.incoming.filter((i) => i.late).sort((a, b) => b.qty - a.qty)[0];

// The one sentence for an item that runs short or depends on a late order. The overview,
// the tables and the item page all use it, so an item never says two different things (D70).
// `actionSub` is a second thing to do ("find ~80 elsewhere"); `detail` is reference only
// (a PO number), shown in the tables and on the item page but not on the Monday list (D76).
export function actionFor(r: ItemResult): {
  action: string;
  actionSub?: string;
  detail?: string;
} {
  const p = r.plan;
  const missed = p?.missedBefore ?? 0;
  const order = p?.orderAtLeast ?? 0;
  const { coveredBy, worthMentioning: showGap } = gapFor(r);
  if (r.status === "late") {
    const late = biggestLatePo(r);
    return {
      action: `Call ${r.vendorName} about the late order`,
      // The late PO isn't counted, so missed is what's short if it never comes (D108).
      actionSub:
        missed > 0
          ? `or buy about ${num(missed)} ${r.unit} from another supplier`
          : undefined,
      detail: late ? `${late.ref}, ${num(late.qty)} ${r.unit}` : undefined,
    };
  }
  if (order > 0)
    return {
      action: `Order at least ${num(order)} ${r.unit}`, // the floor, not an order size (D118)
      // "also" and "elsewhere": a second, separate purchase, not part of the order (D176).
      actionSub: showGap
        ? `also buy about ${num(missed)} ${r.unit} elsewhere for the gap`
        : undefined,
    };
  if (missed > 0)
    return {
      action: `Buy about ${num(missed)} ${r.unit} from another supplier`,
      detail: coveredBy
        ? `then ${coveredBy.ref} arrives ${day(coveredBy.lands)}`
        : undefined,
    };
  return { action: "No order needed" };
}

// The one sentence for a stuck item, in cases, the way Dana counts (D70, D77). What each
// batch cost is on the item page, straight from BlueTide.
export function stuckActionFor(r: ItemResult): string {
  const expired = r.stuck.expired.reduce((t, l) => t + l.qty, 0);
  const atHarbor = r.stock.sellable
    .filter((l) => l.location === HARBOR)
    .reduce((t, l) => t + l.qty, 0);
  // One sentence shape on every row, so the column reads straight down; the reason, the
  // discount and stock that already expired go on lines of their own (D122).
  if (r.expiresUnsold.qty > 0)
    return `${num(r.expiresUnsold.qty)} ${r.unit} will likely expire`;
  if (expired > 0) return `${num(expired)} ${r.unit} already expired`;
  return `${num(atHarbor)} ${r.unit} at Harbor, more than needed`;
}

// The Monday list keeps a stuck row short; the full sentence is on the table and item page (D76).
export function stuckShortFor(r: ItemResult): string {
  const expired = r.stuck.expired.reduce((t, l) => t + l.qty, 0);
  if (r.expiresUnsold.qty > 0)
    return r.demand.stopped && r.demand.lastSale
      ? // Count first, reason after, like every other row (D168).
        `${num(r.expiresUnsold.qty)} ${r.unit} will likely expire · No sales since ${month(r.demand.lastSale)}`
      : expired > 0
        ? `${num(r.expiresUnsold.qty)} ${r.unit} will likely expire · ${num(expired)} already expired`
        : `${num(r.expiresUnsold.qty)} ${r.unit} will likely expire`;
  if (expired > 0) return `${num(expired)} ${r.unit} already expired`;
  return "More at Harbor than needed";
}

const short = (s: string) => (s.length > 40 ? `${s.slice(0, 39)}…` : s);

// The line under the name in a Done row: what was done, when, and the note (D174).
// "Phone order 300 cases, Nov 12 · arrives Feb 4" / "Dumping, Nov 16 · back on the list Nov 23" / null
export function handledTag(r: ItemResult): string | null {
  const parts = r.incoming
    .filter((i) => i.source === "phone")
    .map(
      (i) =>
        `Phone order ${num(i.qty)} ${i.qty === 1 && r.unit === "cases" ? "case" : r.unit}, ${day(i.ordered)} · arrives ${day(i.estimate)}${i.note ? ` · "${short(i.note)}"` : ""}`,
    );
  if (r.matches.length)
    parts.push(
      `Phone order now in BlueTide as ${r.matches.map((m) => m.po).join(", ")}`,
    );
  if (r.handledNote) {
    const { label, rest } = splitNote(r.handledNote.note);
    parts.push(
      `${label}, ${day(r.handledNote.handledOn)} · back on the list ${day(addDays(r.handledNote.handledOn, HANDLED_DAYS))}${rest ? ` · "${short(rest)}"` : ""}`,
    );
  }
  return parts.length ? parts.join(" / ") : null;
}
