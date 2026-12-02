// Turns calc.ts results into exactly what each Monday list shows. No new rules here:
// only picking, sorting and wording.
import { type ItemResult, addDays, gapFor, locationName } from "@/model/calc";
import { DEAD_CODE_PREFIX, HANDLED_DAYS, HARBOR, TODAY } from "@/model/config";
import { day, month, num } from "@/views/shared/format";
import { itemName } from "@/views/shared/item-name";
import { byRunsOut } from "@/views/shared/sort";
import { OLD_ITEMS } from "@/views/shared/wording";
import type {
  AllItemRow,
  HandledRow,
  LatePoRow,
  MondayData,
  Place,
} from "./types";
import {
  actionFor,
  biggestLatePo,
  handledTag,
  lotKey,
  stuckActionFor,
  stuckShortFor,
} from "./wording";

// BlueTide types categories in mixed case ("SHRIMP", "shrimp"); show one spelling.
// ZZ items are all "Misc" in BlueTide; call them what they are.
function categoryLabel(raw: string | null | undefined, code: string): string {
  if (code.startsWith(DEAD_CODE_PREFIX)) return OLD_ITEMS;
  const s = (raw ?? "").trim().toLowerCase();
  return s ? s[0].toUpperCase() + s.slice(1) : "Other";
}

// Stuck stock per place, biggest first (see Place in ./types).
function where(lots: { location: string; qty: number }[]): Place[] {
  const byPlace = new Map<string, number>();
  for (const l of lots)
    byPlace.set(l.location, (byPlace.get(l.location) ?? 0) + l.qty);
  return [...byPlace.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([loc, qty]) => ({
      qty,
      place: locationName(loc),
      harbor: loc === HARBOR,
    }));
}

// All items Outlook for a stuck item: only what happens next. Expired stock is a fact
// about today, so it stays under On hand (D90).
function stuckOutlookFor(r: ItemResult): string {
  const q = r.expiresUnsold.qty;
  if (q > 0)
    return r.demand.stopped && r.demand.lastSale
      ? `${num(q)} ${r.unit} will likely expire · No sales since ${month(r.demand.lastSale)}`
      : `${num(q)} ${r.unit} will likely expire`;
  // Says the rest is fine, which "Expired stock only" didn't (D91).
  const expired = r.stuck.expired.reduce((t, l) => t + l.qty, 0);
  if (expired > 0)
    return r.onHand > 0
      ? `Only the ${num(expired)} expired ${r.unit} need clearing`
      : `All ${num(expired)} ${r.unit} expired`;
  return "More at Harbor than needed";
}

// The date on a stuck item's tile: when the first batch that won't sell expires, or when
// the stock already expired.
function stuckDate(r: ItemResult): {
  dateOn: string;
  dateTo: string;
  dateLabel: "loss from" | "expired" | "first expiry";
} {
  const unsold = new Set(r.expiresUnsold.lots.map(lotKey));
  const unsoldDates = r.stock.sellable
    .filter((l) => unsold.has(lotKey(l)) && l.expiryDate)
    .map((l) => l.expiryDate!)
    .sort();
  if (unsoldDates.length)
    // Not the first lot to expire (it may sell in time): the first one that won't.
    return {
      dateOn: unsoldDates[0],
      dateTo: unsoldDates[unsoldDates.length - 1],
      dateLabel: "loss from",
    };
  const expiredDates = r.stuck.expired
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort();
  if (expiredDates.length)
    return {
      dateOn: expiredDates[expiredDates.length - 1],
      dateTo: expiredDates[expiredDates.length - 1],
      dateLabel: "expired",
    };
  const any = r.stock.sellable
    .map((l) => l.expiryDate)
    .filter((d): d is string => !!d)
    .sort();
  return {
    dateOn: any[0] ?? TODAY,
    dateTo: any[0] ?? TODAY,
    dateLabel: "first expiry",
  };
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

// Counted orders on the way (total, and the next arrival) and late ones; null if nothing (D85).
function onOrderFor(r: ItemResult): AllItemRow["onOrder"] {
  const counted = r.incoming
    .filter((i) => !i.late)
    .sort((a, b) => a.estimate.localeCompare(b.estimate));
  const late = r.incoming.filter((i) => i.late).reduce((t, i) => t + i.qty, 0);
  if (counted.length === 0 && late === 0) return null;
  return {
    qty: counted.reduce((t, i) => t + i.qty, 0),
    next: counted[0] ? counted[0].estimate : null,
    late,
  };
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
    .sort(byRunsOut); // D21

  const lateOrder = results
    .filter((r) => r.status === "late")
    .map((r) => {
      const late = biggestLatePo(r);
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
        soonFrom:
          r.stuck.soonUnderSix.map((l) => l.crossesOn).sort()[0] ?? null,
        reason:
          r.demand.stopped && r.demand.lastSale
            ? `No sales since ${month(r.demand.lastSale)}`
            : undefined,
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
        note: stuckNote(r),
        action: stuckActionFor(r),
        short: stuckShortFor(r),
        ...stuckDate(r),
        rangeFrom: [
          ...r.stuck.expired
            .map((l) => l.expiryDate)
            .filter((d): d is string => !!d),
          stuckDate(r).dateOn,
        ].sort()[0],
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
        said: `Phone order: ${num(i.qty)} ${r.unit}, ${day(i.ordered)}`,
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
          weeksOfStock:
            r.demand.weekly > 0 ? Math.round(r.onHand / r.demand.weekly) : null,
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
