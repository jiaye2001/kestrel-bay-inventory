// What's coming: open POs and phone orders, with arrival dates and auto-matching.
import { AUTO_MATCH_DAYS } from "./config";
import type { Item, Po, Handled } from "./types";
import { addDays, daysBetween } from "./dates";
import { toSellUnits } from "./units";

// ---------- What's coming (D9 ⑥, D12, D16, D29) ----------

export type Incoming = {
  source: "po" | "phone";
  ref: string; // PO number, or "Phone order"
  qty: number; // remaining, in selling units
  orderedQty?: number; // the whole PO, only when part of it was already received (D197)
  received?: number; // what already came in, same units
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
      ...partReceived(po, item),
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

// A partly received PO (PAN-0709: 600 of 1,000 in): the whole order and what came in, in
// selling units, so the item page can say "600 of 1,000 received; 400 still to come" (D197).
function partReceived(
  po: { qtyOrdered: number; qtyReceived: number; uom: string },
  item: Item,
): { orderedQty?: number; received?: number } {
  if (po.qtyReceived <= 0) return {};
  const orderedQty = toSellUnits(po.qtyOrdered, po.uom, item);
  const received = toSellUnits(po.qtyReceived, po.uom, item);
  return orderedQty === null || received === null
    ? {}
    : { orderedQty: Math.round(orderedQty), received: Math.round(received) };
}
