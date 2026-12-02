// View: the item page ("click in and see why"). It only draws what the controller
// (app/item/[code]/page.tsx) already calculated: what we have, what we sell, what's
// coming, and the math behind the Monday screen.
import Link from "next/link";
import HandledForm from "./handled-form";
import HandledNotes from "./handled-notes";
import InfoTip from "./info-tip";
import { Expander, ShowMore } from "./slide-open";
import {
  type ItemResult,
  addDays,
  addMonths,
  gapFor,
  locationName,
  parsePackSize,
} from "@/model/calc";
import { actionFor, lotKey, stuckActionFor } from "./rows";
import {
  HARBOR,
  MAX_FORECAST_WEEKS,
  RECENT_WEEKS,
  SIX_MONTH_LINE_MONTHS,
  TODAY,
} from "@/model/config";
import ContactLinks from "./contact-links";
import { day, dayYear, longDay, num, monthYear } from "./format";
import { itemName } from "./item-name";
import { WAS_DUE_TIP } from "./tips";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
// "a day", "3 days": how far apart two ISO dates are.
function daysBetween(from: string, to: string) {
  const n = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  return n === 1 ? "a day" : `${n} days`;
}
const weeks = (n: number | null) => `${n} ${n === 1 ? "week" : "weeks"}`; // "1 week", not "1 weeks"

const STATUS = {
  order: {
    label: "Runs out soon",
    style: "bg-red-50 text-red-800 ring-red-200",
  },
  late: {
    label: "Late order",
    style: "bg-yellow-50 text-yellow-900 ring-yellow-300",
  },
  stuck: {
    label: "Stock to clear",
    style: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  ok: { label: "OK", style: "bg-green-50 text-green-800 ring-green-200" },
  // Same tags as the All items list, so an item never says "OK" on one page and
  // "Not selling" on the other (D116).
  notSelling: {
    label: "Not selling",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
  old: {
    label: "Old item",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
};

const SIX_MONTHS = `${SIX_MONTH_LINE_MONTHS} months`; // "6 months"

type Contact = { phone: string | null; email: string | null } | null;

export default function ItemPage({
  r,
  contact,
}: {
  r: ItemResult;
  contact: Contact;
}) {
  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          {/* The same header as the Monday screen; the logo goes home (D89). */}
          <Link
            href="/"
            className="flex items-center gap-3 text-xl font-semibold text-white"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-600 text-sm font-bold tracking-wide"
            >
              KB
            </span>
            <span className="whitespace-nowrap">Kestrel Bay</span>
            <span className="hidden font-normal text-navy-100 sm:inline">
              · Monday ordering
            </span>
          </Link>
          <span className="text-sm font-medium text-white">
            {longDay(TODAY)}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 pb-6 pt-6">
        <Detail r={r} contact={contact} />
      </main>
    </div>
  );
}

function Detail({ r, contact }: { r: ItemResult; contact: Contact }) {
  const status =
    STATUS[
      r.status === "ok" && r.dead
        ? "old"
        : r.status === "ok" && r.demand.stopped
          ? "notSelling"
          : r.status
    ];
  const story = storyFor(r);

  // Conclusion first, then the evidence, then the details folded away (D52).
  return (
    <>
      {/* A breadcrumb like the table pages. Every item lives under All items, wherever
          you came from, so it never changes (D89). The item name right below is the last step (D90). */}
      <nav aria-label="Breadcrumb" className="mb-3 text-base">
        <ol className="flex flex-wrap items-baseline gap-x-2">
          <li>
            <Link
              href="/"
              className="inline-block py-2 text-navy-600 hover:underline sm:py-0"
            >
              Monday screen
            </Link>
          </li>
          <li aria-hidden="true" className="text-neutral-400">
            ›
          </li>
          <li>
            <Link
              href="/?view=all"
              className="inline-block py-2 text-navy-600 hover:underline sm:py-0"
            >
              All items
            </Link>
          </li>
        </ol>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          <p className="flex flex-wrap items-center gap-2 text-base text-neutral-700">
            <span
              className={`rounded-md px-2 py-0.5 text-sm ring-1 ${status.style}`}
            >
              {status.label}
            </span>
            <span className="font-medium text-navy-900">
              {itemName(r.item.description)}
            </span>
            <span className="text-sm text-neutral-700">{r.item.code}</span>
          </p>
          <h1 className="mt-2 text-2xl font-semibold leading-snug text-navy-900">
            {story.headline}
          </h1>
          {story.facts && (
            <div className="mt-3 grid max-w-4xl gap-2 sm:grid-cols-3">
              {story.facts.map((f) => (
                <div
                  key={f.label + f.value}
                  className={`rounded-lg px-4 py-2.5 ${f.late ? "bg-yellow-50 ring-1 ring-yellow-300" : "bg-neutral-100"}`}
                >
                  <p
                    className={`text-sm ${f.late ? "text-yellow-900" : "text-neutral-700"}`}
                  >
                    {f.label}
                  </p>
                  <p
                    className={`text-lg font-semibold ${f.late ? "text-yellow-900" : "text-navy-900"}`}
                  >
                    {f.value}
                  </p>
                  {f.sub && (
                    <p
                      className={`text-sm ${f.late ? "text-yellow-900" : "text-neutral-700"}`}
                    >
                      {f.sub}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-700">
            <span>
              {r.vendorLabel}
              {/* The lead time is in a tile on OK pages, so it isn't said twice (D143). */}
              {r.leadWeeks !== null &&
                !story.facts &&
                ` · takes ${weeks(r.leadWeeks)}`}
            </span>
            {contact && (
              <ContactLinks phone={contact.phone} email={contact.email} />
            )}
          </p>
        </div>
        <HandledForm
          code={r.item.code}
          name={itemName(r.item.description)}
          unit={r.unit}
          lbPerCase={parsePackSize(r.item.packSize)}
          leadWeeks={r.leadWeeks ?? 0}
          vendorName={r.vendorName}
          today={TODAY}
          weekly={r.demand.weekly}
          suggested={r.plan?.orderAtLeast ?? 0}
          lastsTo={addDays(TODAY, 7 * r.lostWeeks.length - 1)}
          weeksAfter={r.afterPlan?.weeks ?? []}
          phoneOrders={r.incoming
            .filter((i) => i.source === "phone")
            .map((i) => ({ qty: i.qty, ordered: i.ordered }))}
          // Stock to clear: the job is to sell it off, so there is nothing to order (D58).
          canOrder={!r.dead && r.leadWeeks !== null && r.status !== "stuck"}
          stuck={r.status === "stuck"}
          phoneOnly={r.status === "ok"}
          atHarbor={[...r.stock.sellable, ...r.stock.expired].some(
            (l) => l.location === HARBOR,
          )}
          latePo={
            r.status === "late"
              ? (r.incoming
                  .filter((i) => i.late)
                  .sort((a, b) => b.qty - a.qty)[0]?.ref ?? null)
              : null
          }
          alreadyHandled={r.handled}
        />
      </div>

      <HandledNotes r={r} />

      {(story.steps.length > 0 || story.chart) && (
        <section className="mt-5 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          {story.steps.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {story.steps.map((st, i) => (
                <Step key={i} {...st} />
              ))}
            </div>
          )}
          {story.chart === "weeks" && (
            <StockChart r={r} first={story.steps.length === 0} />
          )}
          {story.chart === "lots" && <LotChart r={r} />}
        </section>
      )}

      <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <WhatWeHave r={r} />
        <WhatWeSell r={r} />
        <WhatsComing r={r} />
        {r.lostWeeks.length > 0 && <WeekByWeek r={r} />}
      </div>
    </>
  );
}

type StepText = {
  when: string; // "Today", "Nov 30 – Dec 6", "If it doesn't come"
  title: string;
  text: string;
  tone: "plain" | "red" | "orange";
  // Order sizes to choose from, each a total: "105 cases → covers through Dec 13" (D164).
  options?: string[];
  optionsLabel?: string; // "Total order size:" so the numbers read as choices, not sums (D165)
};
type Fact = { label: string; value: string; sub?: string; late?: boolean };
type Story = {
  headline: string;
  steps: StepText[];
  chart: "weeks" | "lots" | null;
  // OK items: the verdict stays short and the numbers behind it sit in small tiles (D143).
  facts?: Fact[];
};

// The one sentence and the next steps for this item, in Dana's words (D52, D53).
function storyFor(r: ItemResult): Story {
  const u = r.unit;
  const p = r.plan;
  const { gapEnds, coveredBy, worthMentioning } = gapFor(r);
  const late = r.incoming
    .filter((i) => i.late)
    .sort((a, b) => b.qty - a.qty)[0];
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
            ? `, ${daysBetween(r.runsOut, r.earliestArrival)} after it runs out`
            : ""
        }.`,
        options: sizes(` (incl. ${weeks(r.extraWeeks)} extra stock)`),
        optionsLabel: "Total order size:",
        tone: "plain",
      });
    } else if (coveredBy) {
      steps.push({
        when: "Today",
        title: "No order needed",
        text: `${coveredBy.ref} (${num(coveredBy.qty)} ${u}) arrives ${day(coveredBy.lands)} and covers after that.`,
        tone: "plain",
      });
    }
    if (worthMentioning) {
      steps.push({
        when: `${dayRange(r.runsOut!, addDays(gapEnds, -1))}, before ${p.orderAtLeast > 0 ? "it arrives" : "any new order arrives"}`,
        title: `Buy about ${num(p.missedBefore)} ${unitFor(p.missedBefore, u)} from another supplier`,
        // SHR-1620: the card above already says when the PO on order arrives (D124).
        text: `${coveredBy ? "" : `No new order arrives before ${lands}. `}Alternative: ask ${r.vendorName} to ship sooner.`,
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
            ? `Ordered today, it arrives ${day(r.earliestArrival!)}, in time.`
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
    const unsoldLots = r.expiresUnsold.lots
      .map((l) => ({
        qty: Math.round(l.unsold),
        date:
          r.stock.sellable.find(
            (s) => s.lotNo === l.lotNo && s.location === l.location,
          )?.expiryDate ?? "",
      }))
      .filter((l) => l.date && l.qty > 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    const first: StepText = {
      when: "Today",
      title: "Do not reorder",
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
            // A list of facts, one per line, like a report (D165), instead of one long sentence.
            // SAL-POR8: the 320 crossing soon are named, so they aren't read as part of the 380 (D116).
            text: "Cannot be sold at full price.",
            options: [
              ...(under > 0 ? [`Under ${SIX_MONTHS}: ${num(under)} ${u}`] : []),
              ...(soon > 0
                ? [
                    `Crosses the ${SIX_MONTHS.replace(" months", "-month")} line before selling: ${num(soon)} ${u}`,
                  ]
                : []),
              ...(expired > 0 ? [`Already expired: ${num(expired)} ${u}`] : []),
              ...(allAtHarbor > 0
                ? [
                    `At Harbor (monthly storage charge): ${num(allAtHarbor)} ${u}${expiredAtHarbor > 0 ? `, ${num(expiredAtHarbor)} expired` : ""}`,
                  ]
                : []),
              // Each lot that won't sell in time: its date and how many (D165).
              ...unsoldLots.map(
                (l) =>
                  `Expires unsold: ${dayYear(l.date)} · ${num(l.qty)} ${u}`,
              ),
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
      chart: r.expiresUnsold.qty > 0 ? "lots" : null,
    };
  }

  // OK: one sentence, no steps (D37).
  return {
    headline: r.dead
      ? // Says why zero stock isn't a run-out: no sales, and it can't be ordered (D153).
        "Nothing to do: no stock, and old items are no longer ordered."
      : r.demand.stopped
        ? // No stock and nothing coming: the app can't tell a dropped item from a forgotten
          // one, so it says what it sees and leaves the call to Dana (D154). The month is the
          // last sale's: the last stock went out then.
          r.stock.sellable.length === 0 &&
          r.incoming.length === 0 &&
          r.demand.lastSale
          ? `Out of stock since ${monthYear(r.demand.lastSale)} and not reordered. Order only if customers still ask for it.`
          : `No sales since ${r.demand.lastSale ? dayYear(r.demand.lastSale) : "the start of the data"}, so no order is suggested.`
        : r.leadWeeks === null
          ? "No lead time for this vendor, so the app can't plan an order."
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

function Step({ when, title, text, tone, options, optionsLabel }: StepText) {
  const style = {
    plain: "ring-neutral-300",
    red: "bg-red-50 ring-red-200 text-red-800",
    orange: "bg-orange-50 ring-orange-200 text-orange-900",
  }[tone];
  return (
    <div className={`rounded-xl px-4 py-3 ring-1 ${style}`}>
      <p className={`text-sm ${tone === "plain" ? "text-neutral-700" : ""}`}>
        {when}
      </p>
      <p className="text-xl font-semibold">{title}</p>
      <p
        className={`mt-1 text-base ${tone === "plain" ? "text-neutral-700" : ""}`}
      >
        {text}
      </p>
      {options && options.length > 0 && optionsLabel && (
        <p className="mt-2 text-sm font-medium">{optionsLabel}</p>
      )}
      {options && options.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-base tabular-nums">
          {options.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Cases on the shelf at the start of each week, to the end of the planning window.
// From the week an order placed today lands, the bars are dashed: covered if Dana orders
// today (instead of showing a shortage she is about to fix). Red only when the shelf is empty.
function StockChart({ r, first }: { r: ItemResult; first?: boolean }) {
  const ws = r.lostWeeks;
  const max = Math.max(1, ...ws.map((w) => w.startStock));
  const order = r.plan?.orderAtLeast ?? 0;
  const from = firstCoveredWeek(r);
  return (
    // First in its card (OK items have no steps above): no gap on top (D155).
    <div className={first ? "" : "mt-5"}>
      <p className="text-sm text-neutral-700">
        {r.unit[0].toUpperCase() + r.unit.slice(1)} on the shelf at the start of
        each week
      </p>
      {/* Each week needs about 2.5rem for its date and its −N. On a phone a 14-week chart is
          wider than the screen, so it scrolls sideways instead of squeezing the labels (D119). */}
      <div className="-mx-1 overflow-x-auto overflow-y-hidden px-1">
        <div style={{ minWidth: `${ws.length * 2.5}rem` }}>
          <div className="mt-2 flex h-24 items-end gap-1 border-b border-neutral-300 sm:gap-2">
            {ws.map((w, i) => {
              const ifOrdered = i >= from;
              return (
                <div
                  key={w.start}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                >
                  {(w.arriving > 0 || i === from) && (
                    <span className="text-sm font-semibold text-navy-600">
                      +{num(i === from ? w.arriving + order : w.arriving)}
                    </span>
                  )}
                  {!ifOrdered && (
                    <span
                      className={`text-xs sm:text-sm ${w.startStock === 0 ? "font-medium text-red-700" : "text-neutral-700"}`}
                    >
                      {num(w.startStock)}
                    </span>
                  )}
                  <div
                    className={`w-full max-w-10 rounded-t ${
                      ifOrdered
                        ? "border-2 border-dashed border-navy-600 bg-navy-50"
                        : w.startStock === 0
                          ? "bg-red-500"
                          : "bg-navy-100"
                    }`}
                    style={{
                      height: ifOrdered
                        ? "32px"
                        : // a third shorter than before, so What we have comes sooner (D119)
                          `${Math.max(3, (w.startStock / max) * 64)}px`,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex gap-1 sm:gap-2">
            {ws.map((w, i) => (
              <div
                key={w.start}
                className="min-w-0 flex-1 text-center text-xs leading-tight text-neutral-700 sm:text-sm"
              >
                {/* One line on a laptop ("Nov 16"); month over day on a phone, where a
                    14-week chart leaves each week too narrow (D142). */}
                <span className="block whitespace-nowrap max-sm:hidden">
                  {day(w.start)}
                </span>
                {day(w.start)
                  .split(" ")
                  .map((x, j) => (
                    <span key={j} className="block sm:hidden">
                      {x}
                    </span>
                  ))}
                {i < from && w.missed > 0 && (
                  // The number that matters most: as big as the dates, and bold (D119).
                  <span className="mt-0.5 block text-sm font-semibold tabular-nums text-red-700">
                    −{num(w.missed)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-700">
        {/* Only the keys this chart uses: an OK item has no red, so no red key (D155). */}
        {ws.slice(0, from).some((w) => w.startStock === 0) && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-red-500" /> out
            of stock
          </span>
        )}
        {ws.slice(0, from).some((w) => w.missed > 0) && (
          <span className="text-red-700">−N = sales missed that week</span>
        )}
        {ws.some((w, i) => w.arriving > 0 || i === from) && (
          <span className="text-navy-600">+N = an order arrives</span>
        )}
        {from < ws.length && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border-2 border-dashed border-navy-600" />{" "}
            covered if {num(order)} are ordered today (arrives{" "}
            {day(r.earliestArrival!)})
          </span>
        )}
      </p>
    </div>
  );
}

// Each batch, oldest expiry first (calc.ts sorts them): what sells in time and what will expire (D36).
function LotChart({ r }: { r: ItemResult }) {
  const unsold = new Map(
    r.expiresUnsold.lots.map((l) => [lotKey(l), l.unsold]),
  );
  const lots = r.stock.sellable;
  return (
    <div className="mt-5 space-y-3">
      <p className="text-sm text-neutral-700">
        {r.demand.weekly > 0
          ? "Each lot at the weekly forecast, oldest first"
          : "Each lot. With no sales, none of it sells before it expires."}
      </p>
      {lots.map((l) => {
        const lost = Math.round(unsold.get(lotKey(l)) ?? 0);
        const sells = Math.round(l.qty) - lost;
        return (
          <div key={lotKey(l)}>
            <div className="flex justify-between text-base">
              <span>
                {locationName(l.location)} · expires{" "}
                {l.expiryDate ? day(l.expiryDate) : "—"}
              </span>
              <span className="text-neutral-700">
                {num(l.qty)} {r.unit}
              </span>
            </div>
            {/* Each bar is that lot, split into what sells and what expires; no empty
                track to explain (D125, replaces D113's shared scale). */}
            <div className="mt-1 h-5 w-full overflow-hidden rounded ring-1 ring-neutral-300">
              <div className="flex h-full">
                <div className="bg-navy-100" style={{ flex: sells }} />
                {lost > 0 && (
                  <div
                    className="border-l-2 border-white bg-red-300"
                    style={{ flex: lost }}
                  />
                )}
              </div>
            </div>
            <p className="text-sm">
              {lost > 0 ? (
                <>
                  <span className="text-neutral-700">{num(sells)} sell</span> ·{" "}
                  <span className="font-medium text-red-700">
                    {num(lost)} expire
                  </span>
                </>
              ) : (
                <span className="text-neutral-700">
                  All {num(l.qty)} sell in time
                </span>
              )}
            </p>
          </div>
        );
      })}
      <p className="flex flex-wrap gap-x-4 text-sm text-neutral-700">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-navy-100" /> sells
          before it expires
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-red-300" />{" "}
          expires unsold
        </span>
      </p>
    </div>
  );
}

// The first week (index into lostWeeks) covered by the order Dana places today; past the
// end when there's nothing to order. The chart and the week table grey out from here.
function firstCoveredWeek(r: ItemResult): number {
  return (r.plan?.orderAtLeast ?? 0) > 0 && r.plan
    ? r.plan.arrivalWeek
    : r.lostWeeks.length;
}

// "Dec 6" for one day, "Nov 30 – Dec 6" for a stretch.
const dayRange = (from: string, to: string) =>
  from >= to ? day(from) : `${day(from)} – ${day(to)}`;
// "1 case", "2 cases"; pounds stay "lb".
const unitFor = (n: number, unit: string) =>
  Math.round(n) === 1 && unit === "cases" ? "case" : unit;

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

// "about 36 weeks of sales" (or "more than a year of sales")
function coverText(r: ItemResult): string {
  const weeks =
    r.demand.weekly > 0 ? Math.round(r.onHand / r.demand.weekly) : null;
  if (weeks === null || weeks > MAX_FORECAST_WEEKS)
    return "more than a year of sales";
  return `about ${weeks} ${weeks === 1 ? "week" : "weeks"} of sales`;
}

// The sums behind the steps (D39), as plain lines Dana can check on a calculator.
function mathLines(r: ItemResult): string[] {
  const p = r.plan;
  if (!p || !r.earliestArrival) return [];
  const landsOn = day(r.earliestArrival);
  const endOn = day(addDays(TODAY, 7 * r.lostWeeks.length - 1));
  const { coveredBy } = gapFor(r);
  const lines: string[] = [];
  if (p.missedBefore > 0) {
    if (p.leftAtArrival === 0 && p.expiringBefore === 0)
      lines.push(
        `Before ${landsOn}: ${num(p.salesBefore)} planned sales − ${num(r.onHand)} on hand − ${num(p.arrivingBefore)} arriving = ${num(p.missedBefore)} short.`,
      );
    else if (coveredBy)
      lines.push(
        `Out from ${day(r.runsOut!)} until ${coveredBy.ref} arrives ${day(coveredBy.lands)}: about ${num(p.missedBefore)} short.`,
      );
  }
  if (p.orderAtLeast > 0 && p.simple)
    lines.push(
      `${landsOn}–${endOn}: ${num(p.salesAfter)} planned sales − ${num(p.leftAtArrival)} left by then − ${num(p.arrivingAfter)} arriving = order at least ${num(p.orderAtLeast)}.`,
    );
  else if (p.orderAtLeast > 0)
    lines.push(
      `${landsOn}–${endOn} includes ${weeks(r.extraWeeks)} extra in case the order is late.`,
    );
  return lines;
}

function lotTag(expiry: string | null, soon: Map<string, string>, key: string) {
  if (!expiry) return null;
  if (expiry < TODAY) return <Tag tone="gray">Expired</Tag>;
  if (expiry < addMonths(TODAY, SIX_MONTH_LINE_MONTHS))
    return <Tag tone="dark">Under {SIX_MONTHS}</Tag>;
  const crosses = soon.get(key);
  if (crosses)
    return (
      <Tag tone="light">
        Under {SIX_MONTHS} by {day(crosses)}
      </Tag>
    );
  return null;
}

function WhatWeHave({ r }: { r: ItemResult }) {
  const soon = new Map(
    r.stuck.soonUnderSix.map((l) => [lotKey(l), l.crossesOn]),
  );
  const unsold = new Map(
    r.expiresUnsold.lots.map((l) => [lotKey(l), l.unsold]),
  );
  // Case items with a readable pack size also show pounds, for checking (no unit switch: D36).
  const lbPerCase = r.unit === "cases" ? parsePackSize(r.item.packSize) : null;
  const lots = [...r.stock.sellable, ...r.stock.expired].sort((a, b) =>
    (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
  );
  const places = new Set(r.stock.sellable.map((l) => l.location)).size;
  const expiredQty = sum(r.stock.expired.map((l) => l.qty));

  return (
    <Card
      title="On hand"
      total={`${num(r.onHand)} ${r.unit} to sell${places > 1 ? ` in ${places} places` : places === 1 ? ` at ${locationName(r.stock.sellable[0].location)}` : ""}`}
      sub={
        [
          expiredQty > 0 ? `+${num(expiredQty)} expired, can't be sold` : null,
          lbPerCase && r.onHand > 0
            ? `≈ ${num(r.onHand * lbPerCase)} lb (${lbPerCase} lb a case)`
            : null,
        ]
          .filter(Boolean)
          .join(" · ") || undefined
      }
    >
      {lots.length === 0 ? (
        <p className="text-sm text-neutral-700">No sellable stock.</p>
      ) : (
        <MiniTable
          head={["Where", "Qty", "Expires"]}
          rows={lots.map((l) => [
            <span key="w">
              {locationName(l.location)}
              <span className="block text-sm text-neutral-600">
                Lot {l.lotNo ?? "—"}
                {l.location === HARBOR &&
                  l.receivedDate &&
                  ` · stored since ${monthYear(l.receivedDate)}`}
                {l.note && ` · ${l.note}`}
              </span>
            </span>,
            <span key="q">{num(l.qty)}</span>,
            <span key="e">
              <span className="whitespace-nowrap">
                {l.expiryDate ? dayYear(l.expiryDate) : "—"}
              </span>
              <span className="block">
                {lotTag(l.expiryDate, soon, lotKey(l))}
              </span>
              {unsold.get(lotKey(l)) && (
                <span className="mt-1 block text-sm text-red-700">
                  ~{num(unsold.get(lotKey(l))!)} expire unsold
                </span>
              )}
            </span>,
          ])}
        />
      )}
      <ul className="mt-2 space-y-1 text-sm text-neutral-700">
        {r.stock.notCounted.map((n, i) => (
          <li key={i}>
            {locationName(n.location)}: {num(n.qty)} {r.unit} (not counted)
          </li>
        ))}
        {r.flags
          .filter((f) => !f.includes("listed twice"))
          .map((f) => (
            <li key={f} className="text-amber-800">
              Data issue: {f}
            </li>
          ))}
      </ul>
    </Card>
  );
}

// "Expect 33–98 cases a week": the same numbers as the week table, not one average.
// "Expect" and the unit make it read as a forecast, not a guess (D117).
function sellRange(r: ItemResult): string {
  const ws = (r.lostWeeks.length ? r.lostWeeks : r.weeks).map((w) => w.planned);
  if (ws.length === 0) return `${num(r.demand.weekly)} a week`;
  const lo = Math.min(...ws);
  const hi = Math.max(...ws);
  return `Forecast: ${lo === hi ? num(lo) : `${num(lo)}–${num(hi)}`} ${unitFor(hi, r.unit)} a week`;
}

function WhatWeSell({ r }: { r: ItemResult }) {
  const d = r.demand;
  const planned = r.lostWeeks.map((w) => w.usual);
  return (
    <Card title="Sales" total={d.stopped ? "Not selling" : sellRange(r)}>
      {/* The rule once; every week's numbers live in one table under Show the math (D166). */}
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
        <dt className="text-neutral-700">Last {RECENT_WEEKS} weeks</dt>
        <dd className="font-medium text-navy-900">
          {num(d.recentAvg)} a week on average
        </dd>
        {!d.stopped && planned.length > 0 && (
          <>
            <dt className="inline-flex items-center gap-1 text-neutral-700">
              Forecast
              <InfoTip
                text={`Same week last year: ${dayYear(d.lastYearFrom)} to ${dayYear(d.lastYearTo)}. A week with no sales (likely out of stock) uses last year's average of the other weeks, ${num(d.lastYearAvg)}.`}
              />
            </dt>
            <dd className="text-neutral-800">
              Larger of the {RECENT_WEEKS}-week average and the same week last
              year, week by week (Show the math).
            </dd>
          </>
        )}
        {!d.stopped && planned.length > 0 && r.leadWeeks !== null && (
          <>
            <dt className="text-neutral-700">Planning window</dt>
            <dd className="text-neutral-800">
              {/* The rule, then the date it reaches when booked orders stretch it (D72, D161). */}
              {weeks(planned.length)} (lead time {weeks(r.leadWeeks)} + extra
              stock {weeks(r.extraWeeks)}
              {planned.length > r.leadWeeks + (r.extraWeeks ?? 0)
                ? ` = ${weeks(r.leadWeeks + (r.extraWeeks ?? 0))}; extended ${weeks(planned.length - r.leadWeeks - (r.extraWeeks ?? 0))} to the last booked order, ${day(
                    r.booked
                      .map((b) => b.shipDate)
                      .sort()
                      .slice(-1)[0],
                  )}`
                : ""}
              ).
            </dd>
          </>
        )}
      </dl>
      {d.stopped && (
        <p className="mt-1 text-sm text-neutral-700">
          No sales in the last {RECENT_WEEKS} weeks
          {d.lastSale ? ` (last sale ${dayYear(d.lastSale)})` : ""}.
        </p>
      )}

      <h3 className="mt-4 text-sm font-medium">Booked, not shipped yet</h3>
      {r.booked.length === 0 ? (
        <p className="text-sm text-neutral-700">None.</p>
      ) : (
        <>
          <ShowMore label={`Show ${r.booked.length} orders`}>
            <MiniTable
              head={["Ships", "Customer", "Qty"]}
              rows={r.booked.map((b) => [
                day(b.shipDate),
                b.customer,
                num(b.qty),
              ])}
            />
          </ShowMore>
        </>
      )}
    </Card>
  );
}

function WhatsComing({ r }: { r: ItemResult }) {
  const counted = sum(r.incoming.filter((i) => !i.late).map((i) => i.qty));
  const late = sum(r.incoming.filter((i) => i.late).map((i) => i.qty));
  return (
    <Card
      title="On order"
      total={
        counted > 0
          ? `${num(counted)} ${r.unit} counted`
          : r.incoming.length
            ? "Nothing counted"
            : "Nothing on order"
      }
      sub={late > 0 ? `+${num(late)} late, not counted` : undefined}
      empty={r.incoming.length === 0}
    >
      <div className="space-y-3">
        {r.incoming.map((p) => (
          <div key={p.ref + p.ordered} className="text-sm">
            <p className="font-medium">
              {p.ref} · {num(p.qty)} {r.unit}
              {p.late && <Tag tone="amber">Late, arrival unknown</Tag>}
              {p.source === "phone" && (
                <Tag tone="gray">Entered in the app</Tag>
              )}
            </p>
            <ul className="mt-1 space-y-0.5 text-neutral-700">
              <li>Ordered {dayYear(p.ordered)}</li>
              <li>
                App ETA: {dayYear(p.estimate)} (ordered + {r.leadWeeks} weeks)
              </li>
              {/* "Counted from" was always the estimate again, so it read as a second date (D117). */}
              {p.late && (
                <li className="text-amber-800">Not counted: arrival unknown</li>
              )}
              {p.blueTideDue && (
                <li className="inline-flex items-center gap-1">
                  BlueTide date: {dayYear(p.blueTideDue)}
                  <InfoTip text={WAS_DUE_TIP} alignRight />
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
      {r.flags
        .filter((f) => f.includes("listed twice"))
        .map((f) => (
          <p key={f} className="mt-2 text-sm text-neutral-700">
            {f}
          </p>
        ))}
    </Card>
  );
}

function WeekByWeek({ r }: { r: ItemResult }) {
  const weeks = r.lostWeeks;
  const anyExpiring = weeks.some((w) => w.expiring > 0);
  const from = firstCoveredWeek(r);
  const math = mathLines(r);
  // Fourteen weeks of zeros say nothing: one line instead (D154).
  if (
    weeks.every(
      (w) => !w.startStock && !w.planned && !w.arriving && !w.endStock,
    )
  )
    return (
      <Card
        title="Show the math"
        total="Nothing to project: no stock, no sales and nothing on order"
        empty
      >
        {null}
      </Card>
    );
  return (
    <Card
      title="Show the math"
      total={`Week by week, next ${weeks.length} weeks`}
    >
      {math.length > 0 && (
        <ul className="mb-2 list-disc space-y-1 pl-5 text-base text-neutral-800">
          {math.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
      {/* Every week's numbers in one row, left to right: where the forecast comes from, what is
          booked, the plan, then the stock (D166). Scrolls sideways on a phone. */}
      <div className="-mx-1 overflow-x-auto overflow-y-hidden px-1">
        <table className="w-full min-w-[40rem] text-base">
          <thead>
            <tr className="border-b border-neutral-300 text-left align-bottom text-base font-semibold text-neutral-800">
              <th className="py-1 pr-3">Week of</th>
              <th className="pr-3">Last year</th>
              <th className="pr-3">Forecast</th>
              <th className="pr-3">Booked</th>
              <th className="pr-3">Plan</th>
              <th className="pr-3">Arriving</th>
              {anyExpiring && (
                <th className="hidden pr-3 sm:table-cell">Expiring</th>
              )}
              <th className="pr-3">Short</th>
              <th>Stock left</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w, i) => (
              <tr
                key={w.start}
                className={`border-b border-neutral-100 ${i >= from ? "text-neutral-600" : ""}`}
              >
                <td className="whitespace-nowrap py-1 pr-3">{day(w.start)}</td>
                <td className="pr-3">
                  {(r.demand.lastYearByWeek[i] ?? 0) > 0
                    ? num(r.demand.lastYearByWeek[i])
                    : "–"}
                </td>
                <td className="pr-3">{num(w.usual)}</td>
                <td className="pr-3">{w.booked ? num(w.booked) : "—"}</td>
                <td className="pr-3 font-semibold">{num(w.planned)}</td>
                <td className="pr-3">{w.arriving ? num(w.arriving) : "—"}</td>
                {anyExpiring && (
                  <td className="hidden pr-3 sm:table-cell">
                    {w.expiring ? num(w.expiring) : "—"}
                  </td>
                )}
                {i >= from ? (
                  <td colSpan={2} className="text-sm text-navy-600">
                    covered if ordered today
                  </td>
                ) : (
                  <>
                    <td
                      className={`pr-3 ${w.missed > 0 ? "font-medium text-red-700" : ""}`}
                    >
                      {w.missed > 0 ? num(w.missed) : "—"}
                    </td>
                    <td>{num(w.endStock)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* One line per column, so each rule reads on its own (D156, D166). */}
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-neutral-700">
        <li>
          Last year: sales in the same week one year earlier. &ldquo;–&rdquo; =
          no sales (likely out of stock); last year&apos;s average of the other
          weeks is used.
        </li>
        <li>
          Forecast: larger of the {RECENT_WEEKS}-week average (
          {num(r.demand.recentAvg)}) and Last year.
        </li>
        <li>Booked: customer orders placed, not shipped.</li>
        <li>Plan: larger of Forecast and Booked, not both added.</li>
        <li>
          Arriving: orders counted that week. Late orders are not counted.
        </li>
        <li>Short: sales missed that week, because the shelf is empty.</li>
        <li>Stock left: what is on the shelf at the end of the week.</li>
      </ul>
    </Card>
  );
}

function Tag({
  tone,
  children,
}: {
  tone: "gray" | "dark" | "light" | "amber";
  children: React.ReactNode;
}) {
  const style = {
    gray: "bg-neutral-100 text-neutral-700 ring-neutral-300",
    dark: "bg-orange-50 text-orange-800 ring-orange-300",
    light: "bg-amber-50 text-orange-600 ring-orange-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
  }[tone];
  return (
    <span
      className={`ml-2 inline-block rounded px-1.5 py-0.5 text-sm font-normal ring-1 ${style}`}
    >
      {children}
    </span>
  );
}

// One folded detail row: the summary always shows, the evidence opens on a click (D52).
function Card({
  title,
  total,
  sub,
  empty,
  children,
}: {
  title: string;
  total: string;
  sub?: string;
  empty?: boolean; // nothing to open: a plain row, so "Nothing on order" isn't said twice (D110)
  children: React.ReactNode;
}) {
  if (empty)
    return (
      <div className="flex items-baseline justify-between gap-3 border-b border-neutral-200 px-5 py-3 last:border-0">
        <span className="font-semibold text-navy-800">
          {/* An invisible chevron keeps the title lined up with the rows that open. */}
          <span aria-hidden="true" className="invisible mr-2 inline-block">
            ›
          </span>
          {title}
        </span>
        <span className="text-right text-neutral-700">{total}</span>
      </div>
    );
  // Slides open like every other part of the app (D146).
  return (
    <Expander
      title={title}
      summary={
        <>
          {total}
          {sub && <span className="block text-sm text-neutral-600">{sub}</span>}
        </>
      }
    >
      {/* Capped width: rows and tables stay readable on a wide screen (D113). */}
      <div className="px-5 pb-4">
        <div className="max-w-3xl">{children}</div>
      </div>
    </Expander>
  );
}

function MiniTable({
  head,
  rows,
}: {
  head: React.ReactNode[];
  rows: React.ReactNode[][];
}) {
  return (
    <table className="w-full text-base">
      <thead>
        <tr className="border-b border-neutral-300 text-left text-base text-neutral-800">
          {head.map((h, i) => (
            <th key={i} className="py-1 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-neutral-100 last:border-0">
            {row.map((c, j) => (
              <td key={j} className="py-1 pr-2 align-top">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
