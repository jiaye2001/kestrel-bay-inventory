// The item page's headline, next steps and fact tiles, in Dana's words (D52, D53).
import { type ItemResult, addDays, gapFor } from "@/model/calc";
import { HARBOR, TODAY } from "@/model/config";
import {
  day,
  dayYear,
  daysApart,
  month,
  monthYear,
  num,
  weeks,
} from "@/views/shared/format";
import { actionFor, biggestLatePo, stuckActionFor } from "@/views/rows/wording";
import { SIX_MONTHS, coverText, shortRange, sum, unitFor } from "./wording";

export type StepText = {
  when: string; // "Today", "Nov 30 – Dec 6", "If it doesn't come"
  title: string;
  text: string;
  tone: "plain" | "red" | "orange";
  // Order sizes to choose from, each a total: "105 cases → covers through Dec 13" (D164).
  options?: string[];
  optionsLabel?: string; // "Total order size:" so the numbers read as choices, not sums (D165)
};
type Fact = { label: string; value: string; sub?: string; late?: boolean };
export type Story = {
  headline: string;
  steps: StepText[];
  chart: "weeks" | "lots" | null;
  // OK items: the verdict stays short and the numbers behind it sit in small tiles (D143).
  facts?: Fact[];
};

// The one sentence and the next steps for this item, in Dana's words (D52, D53).
export function storyFor(r: ItemResult): Story {
  const u = r.unit;
  const p = r.plan;
  const { gapEnds, coveredBy, worthMentioning } = gapFor(r);
  const late = biggestLatePo(r);
  const { action } = actionFor(r); // the same words as the Monday screen (D70)
  const lands = r.earliestArrival ? day(r.earliestArrival) : "";
  const windowEnd = day(addDays(TODAY, 7 * r.lostWeeks.length - 1));
  // One total and one date, the same words as the form: "324 cases cover through Jan 10
  // (4 more weeks)". The week-by-week numbers are in Show the math (D118, D162).
  // Two totals to choose from, never added together: the least, and a few weeks more (D164).
  const more = r.afterPlan?.weeks ?? [];
  const sizes = (note: string): string[] =>
    p && p.orderAtLeast > 0
      ? [
          `${num(p.orderAtLeast)} ${u} → covers through ${windowEnd}${note}`,
          ...(more.length > 0
            ? [
                `${num(p.orderAtLeast + more.reduce((a, b) => a + b, 0))} ${u} → covers through ${day(addDays(TODAY, 7 * (r.lostWeeks.length + more.length) - 1))} (${weeks(more.length)} longer)`,
              ]
            : []),
        ]
      : [];
  // What to do today first, then the gap before it lands (D70, D110).
  const shortSteps = (): StepText[] => {
    if (!p) return [];
    const steps: StepText[] = [];
    if (p.orderAtLeast > 0) {
      steps.push({
        when: "Today",
        // "At least": it's the floor that lasts to the end of the window, not an order size.
        // Dana decides how long an order should last; each extra week tells her the cost (D118).
        title: `Order at least ${num(p.orderAtLeast)} ${u}`,
        // A gap too small to buy for (LOB-MEAT: under a day of sales) is still said
        // honestly, like the Runs out soon table (D106, D116).
        text: `Arrives ${lands}${
          !worthMentioning &&
          r.runsOut &&
          r.earliestArrival &&
          r.earliestArrival > r.runsOut
            ? `, ${daysApart(r.runsOut, r.earliestArrival)} after it runs out`
            : ""
        }.`,
        options: sizes(` (incl. ${weeks(r.extraWeeks)} extra stock)`),
        optionsLabel: "Total order size:",
        tone: "plain",
      });
    } else if (coveredBy) {
      steps.push({
        when: "Today",
        // Not "No order needed" next to a red "Buy" card (D176): name the order already coming.
        title: `Next order: ${coveredBy.ref}`,
        text: `${num(coveredBy.qty)} ${u} arrive ${day(coveredBy.lands)}. No new order needed.`,
        tone: "plain",
      });
    }
    if (worthMentioning) {
      steps.push({
        when: `${shortRange(r.runsOut!, addDays(gapEnds, -1))}, before ${p.orderAtLeast > 0 ? "it arrives" : "any new order arrives"}`,
        title: `Buy about ${num(p.missedBefore)} ${unitFor(p.missedBefore, u)} from another supplier`,
        // SHR-1620: the card above already says when the PO on order arrives (D124).
        // One fact per line, so the alternative doesn't run on from the sentence before (D179).
        text: coveredBy ? "" : `No new order arrives before ${lands}.`,
        options: [
          `Alternative: ask ${r.vendorName} to ship sooner.`,
          ...(() => {
            // The gap comes from the app's estimate; BlueTide may say earlier (SHR-1620, D176).
            const due = coveredBy
              ? r.incoming.find((i) => i.ref === coveredBy.ref)?.blueTideDue
              : null;
            return due && due < coveredBy!.lands
              ? [`BlueTide date: ${day(due)}. If confirmed, no gap.`]
              : [];
          })(),
        ],
        tone: "red",
      });
    }
    return steps;
  };

  if (r.status === "late" && late) {
    return {
      headline: `Runs out ${day(r.runsOut!)} unless the late order arrives.`,
      steps: [
        {
          when: "Today",
          title: action,
          // What a call to the vendor needs: the PO and the date they gave. The app's own
          // estimate is in On order and the Late orders table (D144).
          text: `${late.ref} · ${num(late.qty)} ${u}${late.blueTideDue ? `, due ${day(late.blueTideDue)} (BlueTide)` : ""}. Not counted until it arrives.`,
          tone: "plain",
        },
        ...(p && p.missedBefore > 0
          ? [
              {
                when: "If it does not arrive",
                title:
                  p.orderAtLeast > 0
                    ? `Order at least ${num(p.orderAtLeast)} ${u}; buy about ${num(p.missedBefore)} from another supplier`
                    : `Buy about ${num(p.missedBefore)} ${u} from another supplier`,
                // Short: the title already says 538 (D118).
                text: `A new order arrives ${lands} at the earliest.`,
                options: sizes(""),
                optionsLabel: "Total order size:",
                tone: "red" as const,
              },
            ]
          : []),
      ],
      chart: "weeks",
    };
  }

  if (r.status === "order") {
    return {
      headline: `Runs out ${day(r.runsOut!)}. ${
        coveredBy && (!p || p.orderAtLeast === 0)
          ? `The next order arrives ${day(coveredBy.lands)}.`
          : r.earliestArrival! <= r.runsOut!
            ? `An order placed today arrives ${day(r.earliestArrival!)}, in time.`
            : `A new order arrives ${day(r.earliestArrival!)} at the earliest.`
      }`,
      steps: shortSteps(),
      chart: "weeks",
    };
  }

  if (r.status === "stuck") {
    const under = sum(r.stuck.underSix.map((l) => l.qty));
    const soon = sum(r.stuck.soonUnderSix.map((l) => l.unsold));
    const expired = sum(r.stuck.expired.map((l) => l.qty));
    const atHarbor = sum(
      r.stock.sellable.filter((l) => l.location === HARBOR).map((l) => l.qty),
    );
    // Every case at Harbor costs storage, expired or not: the same count as the overview tag.
    const expiredAtHarbor = sum(
      r.stock.expired.filter((l) => l.location === HARBOR).map((l) => l.qty),
    );
    const allAtHarbor = atHarbor + expiredAtHarbor;
    const harbor =
      allAtHarbor > 0
        ? expiredAtHarbor === allAtHarbor
          ? ` All ${num(allAtHarbor)} are at Harbor (monthly storage charge).`
          : ` ${num(allAtHarbor)} ${u} are at Harbor (monthly storage charge)${expiredAtHarbor > 0 ? `, ${num(expiredAtHarbor)} of them expired` : ""}.`
        : "";
    const onOrder = sum(r.incoming.map((i) => i.qty));
    const first: StepText = {
      when: "Today",
      title:
        r.dead || r.demand.stopped ? "Do not reorder" : "No reorder needed yet",
      text: r.dead
        ? "Old item: no longer ordered."
        : r.demand.stopped
          ? `No sales since ${r.demand.lastSale ? dayYear(r.demand.lastSale) : "the start of the data"}.`
          : `${num(r.onHand)} ${u} is ${coverText(r)}. ${onOrder > 0 ? `${num(onOrder)} more on order.` : "Nothing is on order."}`,
      tone: "plain",
    };
    const second: StepText =
      under + soon > 0
        ? {
            when: "Before it expires",
            title: "Discount or dump",
            // Only what to do, one action per line (D171). The facts behind it (under 6 months,
            // each lot's date) are in the headline and the lot chart right below.
            text: "",
            options: [
              r.demand.stopped
                ? `Discount or dump ${num(r.expiresUnsold.qty)} ${u}${r.demand.lastSale ? ` · No sales since ${month(r.demand.lastSale)}` : ""}`
                : `Sell about ${num(under + soon - r.expiresUnsold.qty)} ${u} at a discount (under ${SIX_MONTHS})`,
              // The rest expires even at a discount (D176): said next to the discount so the
              // two numbers read together (SAL-POR6: 773 to sell, 577 expire anyway).
              ...(!r.demand.stopped && r.expiresUnsold.qty > 0
                ? [
                    `About ${num(r.expiresUnsold.qty)} ${u} will likely expire anyway`,
                  ]
                : []),
              ...(expired > 0 ? [`Dump ${num(expired)} expired ${u}`] : []),
              ...(allAtHarbor > 0
                ? [
                    `${num(allAtHarbor)} ${u} at Harbor (monthly storage charge)`,
                  ]
                : []),
            ],
            tone: "orange",
          }
        : expired > 0
          ? {
              when: "Today",
              title: "Dump the expired stock",
              text: `${num(expired)} ${u} are past expiry and cannot be sold.${harbor}`,
              tone: "orange",
            }
          : {
              when: "Soon",
              title: "Sell down the Harbor stock",
              // The Harbor reason lives here only, not again under On hand (D124).
              text: `${num(atHarbor)} ${u} are at Harbor (monthly storage charge).${r.harborTooLong?.weeksOfCover != null ? ` ${r.harborTooLong.weeksOfCover} weeks of stock; about ${r.coverWeeks} needed.` : ""}`,
              tone: "orange",
            };
    return {
      headline: `${stuckActionFor(r)}.`, // word for word the Monday screen row (D70)
      steps: [first, second],
      // Every Stock to clear page shows its lots, expired ones included (D172).
      chart:
        r.expiresUnsold.qty > 0 || r.stock.expired.length > 0 ? "lots" : null,
    };
  }

  // OK: one sentence, no steps (D37).
  return {
    headline: r.dead
      ? // Says why zero stock isn't a run-out: no sales, and it can't be ordered (D153).
        "No action needed: no stock, and old items are not reordered."
      : r.demand.stopped
        ? // No stock and nothing coming: the app can't tell a dropped item from a forgotten
          // one, so it says what it sees and leaves the call to Dana (D154). The month is the
          // last sale's: the last stock went out then.
          r.stock.sellable.length === 0 &&
          r.incoming.length === 0 &&
          r.demand.lastSale
          ? `Out of stock since ${monthYear(r.demand.lastSale)}; not reordered. Reorder only on customer demand.`
          : `No sales since ${r.demand.lastSale ? dayYear(r.demand.lastSale) : "the start of the data"}, so no order is suggested.`
        : r.leadWeeks === null
          ? "No lead time on file for this vendor. No order plan."
          : "No order needed",
    steps: [],
    // OK items get the same weekly chart, so a tight week (PAN-0507: 13 cases on Dec 21,
    // just before the 600 arrive) shows without opening Show the math (D155).
    chart: r.dead || r.demand.stopped || r.leadWeeks === null ? null : "weeks",
    facts:
      r.dead || r.demand.stopped || r.leadWeeks === null
        ? undefined
        : okFacts(r),
  };
}

// OK items: when stock alone isn't enough, the order already coming is what makes it fine,
// so the sentence says so (PAN-0507: 340 cases + 600 arriving Dec 28).
function okFacts(r: ItemResult): Fact[] {
  const coming = r.incoming
    .filter((i) => !i.late)
    .sort((a, b) => a.estimate.localeCompare(b.estimate));
  const weeksOnHand =
    r.demand.weekly > 0 ? r.onHand / r.demand.weekly : Infinity;
  const facts: Fact[] = [
    {
      label: "On hand",
      value: `${num(r.onHand)} ${r.unit}`,
      sub: coverText(r),
    },
  ];
  // When stock alone isn't enough, the order already coming is what makes it fine
  // (PAN-0507: 340 cases + 600 arriving Dec 28), so it gets its own tile.
  if (coming.length && weeksOnHand < (r.leadWeeks ?? 0))
    facts.push({
      label: "On order",
      value: `${num(sum(coming.map((i) => i.qty)))} ${r.unit}`,
      sub: `next arrives ${day(coming[0].estimate)}`,
    });
  facts.push({
    label: "A new order takes",
    value: weeks(r.leadWeeks), // the vendor is on the line right below (D143)
  });
  // An OK item can still have a late PO (it's in the Late orders table), so say it here
  // instead of only inside On order (D122).
  for (const i of r.incoming.filter((x) => x.late))
    facts.push({
      label: "Late order",
      value: i.ref,
      sub: `${num(i.qty)} ${r.unit} · not needed to stay in stock`,
      late: true,
    });
  return facts;
}
