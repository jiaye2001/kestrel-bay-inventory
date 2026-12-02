// View helper: turns calc.ts results into exactly what each screen shows. No new rules here:
// only picking, sorting and wording.
import { type ItemResult, addDays, gapFor, locationName } from "@/model/calc";
import { DEAD_CODE_PREFIX, HANDLED_DAYS, HARBOR, TODAY } from "@/model/config";
import { day, month, num, monthYear } from "./format";
import { itemName } from "./item-name";

export type RunsOutRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  code: string;
  name: string;
  vendor: string;
  runsOut: string | null;
  earliestArrival: string;
  missedBefore: number; // sales we miss before any new order can land (D39)
  orderAtLeast: number; // least to order today so we don't run out once it lands (D39)
  unit: string;
  action: string; // the one sentence every screen shows for this item (D70)
  actionSub?: string;
  detail?: string;
  planUntil: string; // the last day the plan looks at: "No new order needed through Feb 21" (D109)
  gapEnds: string; // the day the gap closes: a new order or a PO already on the way lands (D103)
  showGap: boolean;
  coveredBy: { qty: number; lands: string } | null; // a PO on the way that closes the gap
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
  estimate: string; // order date + real lead time: what decides it's late
  missedBefore: number; // short if the late PO never comes (D108)
  earliestArrival: string; // a new order placed today lands (D109)
  orderAtLeast: number; // and what a new order would need to be then
  action: string; // the one sentence every screen shows (D70)
  actionSub?: string;
  detail?: string;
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
  where: string;
  atHarbor: boolean;
  harborQty: number; // stuck stock sitting at Harbor, paying storage (D69)
  old: boolean; // an old (ZZ / discontinued) item: listed last, under "Old items" (D98)
  dataNote?: string; // a BlueTide oddity worth saying on the row, so it isn't read as a bug (D100)
  note?: string;
  action: string; // "~577 cases (~$34,842) won't sell in time": tables and item page (D70)
  short: string; // the Monday list's shorter sentence (D76)
  dateOn: string; // the date on the tile: first batch that expires unsold, or that expired
  dateLabel: "loss from" | "expired" | "first expiry";
};

export type HandledRow = {
  code: string;
  name: string;
  said: string; // "I ordered 600 cases on Nov 12" / "No order needed"
  until: string | null; // when "No order needed" ends; null for phone orders
  note: string;
};

// BlueTide types categories in mixed case ("SHRIMP", "shrimp"); show one spelling.
// ZZ items are all "Misc" in BlueTide; call them what they are.
export function categoryLabel(
  raw: string | null | undefined,
  code: string,
): string {
  if (code.startsWith(DEAD_CODE_PREFIX)) return "Old items";
  const s = (raw ?? "").trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : "Other";
}

// One row per frozen item, for search and the All items table (D43, D65).
export type AllItemRow = {
  code: string;
  name: string;
  category: string; // cleaned: "Shrimp", "Salmon"..., ZZ items are "Old items"
  vendor: string; // full label, still searchable
  region: string; // "Vietnam": short enough for one line in the table (D85)
  status: "order" | "late" | "stuck" | "ok" | "old" | "notSelling";
  onHand: number;
  expired: number; // expired cases still on the books, shown next to on hand
  unit: string;
  outlook: string; // "Runs out Dec 23" / "OK through Feb 21" / "~577 won't sell in time": as on the Monday screen (D70, D88)
  onOrder: string; // "600 · Jan 25": what's coming and counted, so Dana doesn't order twice (D85)
  runsOut: string | null; // for "Needs action first" (D86)
  handled: string | null;
};

// Every PO that's past our estimate and still not here: the list Dana chases Bien Xanh
// with. itemRunsOut is set only when the item runs short without it (D107).
export type LatePoRow = {
  key: string;
  code: string;
  name: string;
  vendor: string;
  po: string;
  qty: number;
  unit: string;
  estimate: string; // order date + real lead time
  poDue: string | null; // BlueTide's date
  itemRunsOut: string | null;
  handled: string | null;
};

export type MondayData = {
  runsOut: RunsOutRow[];
  lateOrder: LateRow[];
  latePos: LatePoRow[];
  stuck: StuckRow[];
  handled: HandledRow[];
  allItems: AllItemRow[];
};

// Lots are told apart by where they are and their lot number.
export const lotKey = (l: { location: string; lotNo: string | null }) =>
  `${l.location}|${l.lotNo}`;

// "Harbor 1,050 · New Bedford 300"
// "Harbor 140 (since Jun 2025) · New Bedford 300". Harbor bills by the pallet per month,
// so how long it has sat there is the cost Dana can see (D98).
function where(
  lots: { location: string; qty: number; receivedDate?: string | null }[],
): string {
  const byPlace = new Map<string, number>();
  for (const l of lots)
    byPlace.set(l.location, (byPlace.get(l.location) ?? 0) + l.qty);
  // One date only when every Harbor batch came in the same month; otherwise say it's the
  // oldest, so 440 cases don't look 20 months old because of one batch (D99).
  const harborMonths = [
    ...new Set(
      lots
        .filter((l) => l.location === HARBOR && l.receivedDate)
        .map((l) => monthYear(l.receivedDate!)),
    ),
  ];
  const harborSince = lots
    .filter((l) => l.location === HARBOR && l.receivedDate)
    .map((l) => l.receivedDate!)
    .sort()[0];
  // "stored since": readable without a tip (D102).
  const sinceText =
    harborMonths.length > 1 ? "oldest stored since" : "stored since";
  return [...byPlace.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([loc, qty]) =>
        `${locationName(loc)} ${num(qty)}${loc === HARBOR && harborSince ? ` (${sinceText} ${monthYear(harborSince)})` : ""}`,
    )
    .join(" · ");
}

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
    const late = r.incoming
      .filter((i) => i.late)
      .sort((a, b) => b.qty - a.qty)[0];
    return {
      action: `Call ${r.vendorName} about the late order`,
      // The late PO isn't counted, so missed is what's short if it never comes (D108).
      actionSub:
        missed > 0 ? `or buy ~${num(missed)} ${r.unit} elsewhere` : undefined,
      detail: late ? `${late.ref}, ${num(late.qty)} ${r.unit}` : undefined,
    };
  }
  if (order > 0)
    return {
      action: `Order at least ${num(order)} ${r.unit}`, // the floor, not an order size (D118)
      actionSub: showGap
        ? `buy ~${num(missed)} ${r.unit} elsewhere`
        : undefined,
    };
  if (missed > 0)
    return {
      action: `Buy ~${num(missed)} ${r.unit} elsewhere`,
      detail: coveredBy
        ? `then ${coveredBy.ref} lands ${day(coveredBy.lands)}`
        : undefined,
    };
  return { action: "Nothing to order" };
}

// The one sentence for a stuck item, in cases, the way Dana counts (D70, D77). What each
// batch cost is on the item page, straight from BlueTide.
export function stuckActionFor(r: ItemResult): string {
  const expired = r.stuck.expired.reduce((t, l) => t + l.qty, 0);
  const atHarbor = r.stock.sellable
    .filter((l) => l.location === HARBOR)
    .reduce((t, l) => t + l.qty, 0);
  if (r.expiresUnsold.qty > 0) {
    const what = `~${num(r.expiresUnsold.qty)} ${r.unit}`;
    // Stock that already expired is part of the same problem, so it goes in the same sentence.
    const plus = expired > 0 ? `, and ${num(expired)} already expired` : "";
    return r.demand.stopped && r.demand.lastSale
      ? `No sales since ${month(r.demand.lastSale)}, so ${what} will expire${plus}`
      : `${what} won't sell in time${plus}`;
  }
  if (expired > 0) return `${num(expired)} ${r.unit} already expired`;
  return `${num(atHarbor)} ${r.unit} at Harbor, more than needed`;
}

// The Monday list keeps a stuck row short; the full sentence is on the table and item page (D76).
export function stuckShortFor(r: ItemResult): string {
  const expired = r.stuck.expired.reduce((t, l) => t + l.qty, 0);
  if (r.expiresUnsold.qty > 0)
    return r.demand.stopped && r.demand.lastSale
      ? `No sales since ${month(r.demand.lastSale)}, so ~${num(r.expiresUnsold.qty)} ${r.unit} will expire`
      : expired > 0
        ? `~${num(r.expiresUnsold.qty)} ${r.unit} won't sell · ${num(expired)} already expired`
        : `~${num(r.expiresUnsold.qty)} ${r.unit} won't sell in time`;
  if (expired > 0) return `${num(expired)} ${r.unit} already expired`;
  return "More than needed at Harbor";
}

// All items Outlook for a stuck item: only what happens next. Expired stock is a fact
// about today, so it stays under On hand (D90).
function stuckOutlookFor(r: ItemResult): string {
  const q = r.expiresUnsold.qty;
  if (q > 0)
    return r.demand.stopped && r.demand.lastSale
      ? `No sales since ${month(r.demand.lastSale)}, so ~${num(q)} ${r.unit} will expire`
      : `~${num(q)} ${r.unit} won't sell in time`;
  // Says the rest is fine, which "Expired stock only" didn't (D91).
  const expired = r.stuck.expired.reduce((t, l) => t + l.qty, 0);
  if (expired > 0)
    return r.onHand > 0
      ? `Only the ${num(expired)} expired ${r.unit} need clearing`
      : `All ${num(expired)} ${r.unit} expired`;
  return "More than needed at Harbor";
}

// The date on a stuck item's tile: when the first batch that won't sell expires, or when
// the stock already expired.
function stuckDate(r: ItemResult): {
  dateOn: string;
  dateLabel: "loss from" | "expired" | "first expiry";
} {
  const unsold = new Set(r.expiresUnsold.lots.map(lotKey));
  const unsoldDates = r.stock.sellable
    .filter((l) => unsold.has(lotKey(l)) && l.expiryDate)
    .map((l) => l.expiryDate!)
    .sort();
  if (unsoldDates.length)
    // Not the first lot to expire (it may sell in time): the first one that won't.
    return { dateOn: unsoldDates[0], dateLabel: "loss from" };
  const expiredDates = r.stuck.expired
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort();
  if (expiredDates.length)
    return {
      dateOn: expiredDates[expiredDates.length - 1],
      dateLabel: "expired",
    };
  const any = r.stock.sellable
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort();
  return { dateOn: any[0] ?? TODAY, dateLabel: "first expiry" };
}

// "Runs out Dec 23" / "Not selling": the same dates as the Monday screen, not a separate
// weeks-of-stock average that could disagree with them (D70). Items that are fine get "—":
// a date there was read as a run-out day (D97).
function outlookFor(r: ItemResult): string {
  if (r.dead) return "Old item";
  if (r.demand.stopped) return "Not selling";
  if (r.runsOut) return `Runs out ${day(r.runsOut)}`;
  return "—";
}

// "600 · Jan 25" for orders on the way and counted; late ones say so; "—" if nothing (D85).
function onOrderFor(r: ItemResult): string {
  const counted = r.incoming
    .filter((i) => !i.late)
    .sort((a, b) => a.estimate.localeCompare(b.estimate));
  const late = r.incoming.filter((i) => i.late).reduce((t, i) => t + i.qty, 0);
  const parts: string[] = [];
  if (counted.length)
    parts.push(
      `${num(counted.reduce((t, i) => t + i.qty, 0))} · ${day(counted[0].estimate)}`,
    );
  if (late > 0) parts.push(`${num(late)} late`);
  return parts.join(" + ") || "—";
}

// "You ordered 300 on Nov 16" / "Handled until Nov 23" / null
export function handledTag(r: ItemResult): string | null {
  const parts = r.incoming
    .filter((i) => i.source === "phone")
    .map((i) => `You ordered ${num(i.qty)} on ${day(i.ordered)}`);
  if (r.matches.length)
    parts.push(
      `Your order is in BlueTide as ${r.matches.map((m) => m.po).join(", ")}`,
    );
  if (r.handledNote)
    parts.push(
      `Handled until ${day(addDays(r.handledNote.handledOn, HANDLED_DAYS))}`,
    );
  return parts.length ? parts.join(" · ") : null;
}

function stuckNote(r: ItemResult): string | undefined {
  if (r.dead) return "Old item";
  if (r.demand.stopped)
    return r.demand.lastSale
      ? `No sales since ${month(r.demand.lastSale)}`
      : "No sales";
  if (r.harborTooLong?.weeksOfCover)
    return `${r.harborTooLong.weeksOfCover} weeks of stock`;
  return undefined;
}

export function mondayData(results: ItemResult[]): MondayData {
  const runsOut = results
    .filter((r) => r.status === "order")
    .map((r) => ({
      code: r.item.code,
      name: itemName(r.item.description),
      vendor: r.vendorLabel,
      runsOut: r.runsOut,
      earliestArrival: r.earliestArrival!,
      missedBefore: r.plan?.missedBefore ?? 0,
      orderAtLeast: r.plan?.orderAtLeast ?? 0,
      unit: r.unit,
      ...actionFor(r),
      planUntil: addDays(TODAY, 7 * r.lostWeeks.length - 1),
      ...(({ gapEnds, worthMentioning, coveredBy }) => ({
        gapEnds,
        showGap: worthMentioning,
        coveredBy: coveredBy && { qty: coveredBy.qty, lands: coveredBy.lands },
      }))(gapFor(r)),
      handled: handledTag(r),
    }))
    .sort((a, b) => (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999")); // D21

  const lateOrder = results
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
        estimate: late.estimate,
        missedBefore: r.plan?.missedBefore ?? 0,
        earliestArrival: r.earliestArrival!,
        orderAtLeast: r.plan?.orderAtLeast ?? 0,
        ...actionFor(r),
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
        where: where(shown),
        atHarbor: shown.some((l) => l.location === HARBOR),
        harborQty: Math.round(
          shown
            .filter((l) => l.location === HARBOR)
            .reduce((t, l) => t + l.qty, 0),
        ),
        old: r.dead,
        dataNote: r.stuck.expired.some(
          (l) =>
            l.receivedDate && l.expiryDate && l.receivedDate > l.expiryDate,
        )
          ? "Came in after it expired (as BlueTide shows)"
          : undefined,
        note: stuckNote(r),
        action: stuckActionFor(r),
        short: stuckShortFor(r),
        ...stuckDate(r),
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
        said: `I ordered ${num(i.qty)} ${r.unit} on ${day(i.ordered)}`,
        until: null,
        note: i.note ?? "",
      });
    }
  }
  const allItems: AllItemRow[] = results
    .map((r) => {
      // Stuck items won't run out, so "OK through" read as "fine": say what's wrong instead (D88, D90).
      // A late-order item says the date is without the late PO (D97).
      const late = r.incoming
        .filter((i) => i.late)
        .reduce((t, i) => t + i.qty, 0);
      const outlook =
        r.status === "stuck"
          ? stuckOutlookFor(r)
          : r.status === "late"
            ? `${outlookFor(r)} unless the late ${num(late)} arrive`
            : outlookFor(r);
      return {
        code: r.item.code,
        name: itemName(r.item.description),
        category: categoryLabel(r.item.category, r.item.code),
        vendor: r.vendorLabel,
        region: r.vendorRegion,
        // The same status as the Monday screen; items that are fine but not normal get their own words.
        status:
          r.status !== "ok"
            ? r.status
            : r.dead
              ? ("old" as const)
              : r.demand.stopped
                ? ("notSelling" as const)
                : ("ok" as const),
        onHand: Math.round(r.onHand),
        expired: Math.round(r.stock.expired.reduce((t, l) => t + l.qty, 0)),
        unit: r.unit,
        outlook,
        onOrder: onOrderFor(r),
        runsOut: r.runsOut,
        handled: handledTag(r),
      };
    })
    // By name, the way the table reads (D85).
    .sort((a, b) => a.name.localeCompare(b.name));

  const latePos: LatePoRow[] = results
    .flatMap((r) =>
      r.incoming
        .filter((i) => i.late && i.source === "po")
        .map((i) => ({
          key: `${r.item.code}-${i.ref}`,
          code: r.item.code,
          name: itemName(r.item.description),
          vendor: r.vendorLabel,
          po: i.ref,
          qty: Math.round(i.qty),
          unit: r.unit,
          estimate: i.estimate,
          poDue: i.blueTideDue,
          itemRunsOut: r.status === "late" ? r.runsOut : null,
          handled: handledTag(r),
        })),
    )
    // At risk first (soonest run-out), then the oldest late order.
    .sort(
      (a, b) =>
        (a.itemRunsOut ?? "9999").localeCompare(b.itemRunsOut ?? "9999") ||
        a.estimate.localeCompare(b.estimate),
    );

  return { runsOut, lateOrder, latePos, stuck, handled, allItems };
}
