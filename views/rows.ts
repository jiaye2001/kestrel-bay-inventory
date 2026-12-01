// View helper: turns calc.ts results into exactly what each screen shows. No new rules here:
// only picking, sorting and wording.
import { addDays, type ItemResult } from "@/model/calc";
import {
  HANDLED_DAYS,
  HIDE_GAP_UNDER_DAYS,
  LOCATION_NAMES,
} from "@/model/config";
import { itemName } from "./item-name";

export type OrderNowRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  showGap: boolean; // the gap is big enough to mention on the to-do list (D55)
  code: string;
  name: string;
  vendor: string;
  runsOut: string | null;
  earliestArrival: string;
  missedBefore: number; // sales we miss before any new order can land (D39)
  orderAtLeast: number; // least to order today so we don't run out once it lands (D39)
  gapEnds: string; // the short stretch lasts until this day (D53)
  coveredBy: { ref: string; qty: number; lands: string } | null; // an order already coming ends the gap
  extraWeeks: number;
  unit: string;
};

export type LateRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  code: string;
  name: string;
  vendor: string;
  onHand: number;
  unit: string;
  runsOut: string | null;
  po: string;
  poQty: number;
  poDue: string | null; // BlueTide's date
};

export type StuckRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  code: string;
  name: string;
  vendor: string;
  value: number;
  expiresUnsold: { qty: number; value: number }; // D36
  underSix: number;
  soonUnderSix: number;
  expired: number;
  unit: string;
  firstExpiry: string;
  where: string;
  atHarbor: boolean;
  note?: string;
};

export type HandledRow = {
  code: string;
  name: string;
  said: string; // "I ordered 600 cases on Nov 12" / "I know about it"
  until: string | null; // when "I know about it" ends; null for phone orders
  note: string;
};

// BlueTide types categories in mixed case ("SHRIMP", "shrimp"); show one spelling.
// ZZ items are all "Misc" in BlueTide; call them what they are.
export function categoryLabel(
  raw: string | null | undefined,
  code: string,
): string {
  if (code.startsWith("ZZ-")) return "Old items";
  const s = (raw ?? "").trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : "Other";
}

// One row per frozen item, for the All items tab (D43).
export type AllItemRow = {
  code: string;
  name: string;
  category: string; // cleaned: "Shrimp", "Salmon"..., ZZ items are "Old items"
  vendor: string;
  status: "order" | "late" | "stuck" | "ok" | "old" | "notSelling";
  onHand: number;
  unit: string;
  weeksOfStock: number | null; // null = not selling
  handled: string | null;
};

export type MondayData = {
  orderNow: OrderNowRow[];
  lateShipment: LateRow[];
  stuck: StuckRow[];
  handled: HandledRow[];
  allItems: AllItemRow[];
};

const month = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
export const shortDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

// "Harbor 1,050 · New Bedford 300"
function where(lots: { location: string; qty: number }[]): string {
  const byPlace = new Map<string, number>();
  for (const l of lots)
    byPlace.set(l.location, (byPlace.get(l.location) ?? 0) + l.qty);
  return [...byPlace.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([loc, qty]) =>
        `${LOCATION_NAMES[loc] ?? loc} ${Math.round(qty).toLocaleString("en-US")}`,
    )
    .join(" · ");
}

// When an item runs short, what ends the gap: an order already on its way that lands before
// anything ordered today could (SHR-1620: PO-260443 on Jan 25), or else today's order (D53).
export function gap(r: ItemResult): {
  gapEnds: string;
  coveredBy: { ref: string; qty: number; lands: string } | null;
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
        ref: next.source === "phone" ? "your phone order" : next.ref,
        qty: Math.round(next.qty),
        lands: next.estimate,
      }
    : null;
  return {
    gapEnds: coveredBy?.lands ?? r.earliestArrival ?? r.runsOut ?? "",
    coveredBy,
  };
}

// "You ordered 300 on Nov 16" / "Handled until Nov 23" / null
export function handledTag(r: ItemResult): string | null {
  const parts = r.incoming
    .filter((i) => i.source === "phone")
    .map(
      (i) =>
        `You ordered ${Math.round(i.qty).toLocaleString("en-US")} on ${shortDate(i.ordered)}`,
    );
  if (r.matches.length)
    parts.push(
      `Your order is in BlueTide as ${r.matches.map((m) => m.po).join(", ")}`,
    );
  if (r.handledNote)
    parts.push(
      `Handled until ${shortDate(addDays(r.handledNote.handledOn, HANDLED_DAYS))}`,
    );
  return parts.length ? parts.join(" · ") : null;
}

function stuckNote(r: ItemResult): string | undefined {
  if (r.dead)
    return r.item.code.startsWith("ZZ-") ? "Old-system item" : "Discontinued";
  if (r.demand.stopped)
    return r.demand.lastSale
      ? `No sales since ${month(r.demand.lastSale)}`
      : "No sales";
  if (r.harborTooLong?.weeksOfCover)
    return `${r.harborTooLong.weeksOfCover} weeks of stock`;
  return undefined;
}

export function mondayData(results: ItemResult[]): MondayData {
  const orderNow = results
    .filter((r) => r.status === "order")
    .map((r) => ({
      code: r.item.code,
      name: itemName(r.item.description),
      vendor: r.vendorLabel,
      runsOut: r.runsOut,
      earliestArrival: r.earliestArrival!,
      missedBefore: r.plan?.missedBefore ?? 0,
      orderAtLeast: r.plan?.orderAtLeast ?? 0,
      ...gap(r),
      showGap:
        (r.plan?.missedBefore ?? 0) >=
        (r.demand.weekly / 7) * HIDE_GAP_UNDER_DAYS,
      extraWeeks: r.extraWeeks ?? 0,
      unit: r.unit,
      handled: handledTag(r),
    }))
    .sort((a, b) => (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999")); // D21

  const lateShipment = results
    .filter((r) => r.status === "late")
    .map((r) => {
      const late = r.incoming
        .filter((i) => i.late)
        .sort((a, b) => b.qty - a.qty)[0];
      return {
        code: r.item.code,
        name: itemName(r.item.description),
        vendor: r.vendorLabel,
        onHand: Math.round(r.onHand),
        unit: r.unit,
        runsOut: r.runsOut,
        po: late.ref,
        poQty: Math.round(late.qty),
        poDue: late.blueTideDue,
        handled: handledTag(r),
      };
    });

  const stuck = results
    .filter((r) => r.status === "stuck")
    .map((r) => {
      const lots = [
        ...r.stuck.underSix,
        ...r.stuck.soonUnderSix,
        ...r.stuck.expired,
      ];
      const shown = lots.length ? lots : r.stock.sellable; // Harbor-only: show what's at Harbor
      const expiries = shown
        .map((l) => l.expiryDate)
        .filter((d): d is string => !!d)
        .sort();
      return {
        code: r.item.code,
        name: itemName(r.item.description),
        vendor: r.vendorLabel,
        value: r.stuckValue,
        expiresUnsold: {
          qty: r.expiresUnsold.qty,
          value: r.expiresUnsold.value,
        },
        underSix: Math.round(r.stuck.underSix.reduce((t, l) => t + l.qty, 0)),
        soonUnderSix: Math.round(
          r.stuck.soonUnderSix.reduce((t, l) => t + l.unsold, 0),
        ),
        expired: Math.round(r.stuck.expired.reduce((t, l) => t + l.qty, 0)),
        unit: r.unit,
        firstExpiry: expiries[0] ?? "9999-12-31",
        where: where(shown),
        atHarbor: shown.some((l) => l.location === "HCS"),
        note: stuckNote(r),
        handled: handledTag(r),
      };
    })
    .sort((a, b) => b.value - a.value); // D21

  const handled: HandledRow[] = [];
  for (const r of results) {
    if (r.handledNote) {
      handled.push({
        code: r.item.code,
        name: itemName(r.item.description),
        said: "No order needed",
        until: addDays(r.handledNote.handledOn, HANDLED_DAYS),
        note: r.handledNote.note,
      });
    }
    for (const i of r.incoming.filter((x) => x.source === "phone")) {
      handled.push({
        code: r.item.code,
        name: itemName(r.item.description),
        said: `I ordered ${Math.round(i.qty).toLocaleString("en-US")} ${r.unit} on ${shortDate(i.ordered)}`,
        until: null,
        note: i.note ?? "",
      });
    }
  }
  const allItems: AllItemRow[] = results
    .map((r) => ({
      code: r.item.code,
      name: itemName(r.item.description),
      category: categoryLabel(r.item.category, r.item.code),
      vendor: r.vendorLabel,
      // The same status as the tabs; items that are fine but not normal get their own words.
      status:
        r.status !== "ok"
          ? r.status
          : r.dead
            ? ("old" as const)
            : r.demand.stopped
              ? ("notSelling" as const)
              : ("ok" as const),
      onHand: Math.round(r.onHand),
      unit: r.unit,
      weeksOfStock:
        r.demand.weekly > 0 ? Math.round(r.onHand / r.demand.weekly) : null,
      handled: handledTag(r),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  return { orderNow, lateShipment, stuck, handled, allItems };
}
