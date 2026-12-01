// View: the item page ("click in and see why"). It only draws what the controller
// (app/item/[code]/page.tsx) already calculated: what we have, what we sell, what's
// coming, and the math behind the Monday screen.
import Link from "next/link";
import HandledForm from "./handled-form";
import HandledNotes from "./handled-notes";
import InfoTip from "./info-tip";
import {
  addDays,
  addMonths,
  locationName,
  parsePackSize,
  type ItemResult,
} from "@/model/calc";
import { actionFor, gap, stuckActionFor } from "./rows";
import { HARBOR, SIX_MONTH_LINE_MONTHS, TODAY } from "@/model/config";
import { itemName } from "./item-name";

// Whole units everywhere, so Dana can check the math on a calculator (D30).
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const day = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const dayYear = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const weeks = (n: number | null) => `${n} ${n === 1 ? "week" : "weeks"}`; // "1 week", not "1 weeks"

const STATUS = {
  order: {
    label: "Runs out soon",
    style: "bg-red-50 text-red-800 ring-red-200",
  },
  late: {
    label: "Late order",
    style: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  stuck: {
    label: "Stuck with",
    style: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  ok: { label: "OK", style: "bg-green-50 text-green-800 ring-green-200" },
};

const INFO = {
  wasDue:
    "The vendor's original promised date in BlueTide. It isn't updated when a shipment slips, so the app doesn't use it for planning.",
};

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
          <Link
            href="/"
            className="flex items-center gap-3 text-base text-navy-100 hover:text-white"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-600 text-sm font-bold tracking-wide text-white"
            >
              KB
            </span>
            ← Back to Monday screen
          </Link>
          <span className="text-sm font-medium text-white">
            {new Date(TODAY + "T00:00:00Z").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC",
            })}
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
  const status = STATUS[r.status];
  const story = storyFor(r);

  // Conclusion first, then the evidence, then the details folded away (D52).
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-3xl">
          <p className="flex flex-wrap items-center gap-2 text-base text-neutral-600">
            <span
              className={`rounded-md px-2 py-0.5 text-sm ring-1 ${status.style}`}
            >
              {status.label}
            </span>
            <span className="font-medium text-navy-900">
              {itemName(r.item.description)}
            </span>
            <span className="text-sm">{r.item.code}</span>
          </p>
          <h1 className="mt-2 text-2xl font-semibold leading-snug text-navy-900">
            {story.headline}
          </h1>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-600">
            <span>
              {r.vendorLabel}
              {r.leadWeeks !== null && ` · takes ${weeks(r.leadWeeks)}`}
            </span>
            {contact?.phone && (
              <a
                href={`tel:${contact.phone.replace(/\s/g, "")}`}
                className="text-navy-600 hover:underline"
              >
                {contact.phone}
              </a>
            )}
            {contact?.email && (
              <a
                href={`mailto:${contact.email}`}
                className="text-navy-600 hover:underline"
              >
                {contact.email}
              </a>
            )}
          </p>
        </div>
        <HandledForm
          code={r.item.code}
          name={itemName(r.item.description)}
          unit={r.unit}
          lbPerCase={parsePackSize(r.item.packSize)}
          leadWeeks={r.leadWeeks ?? 0}
          vendor={r.vendorLabel}
          today={TODAY}
          weekly={r.demand.weekly}
          phoneOrders={r.incoming
            .filter((i) => i.source === "phone")
            .map((i) => ({ qty: i.qty, ordered: i.ordered }))}
          // Stuck with: the job is to sell it off, so there is nothing to order (D58).
          canOrder={!r.dead && r.leadWeeks !== null && r.status !== "stuck"}
          stuck={r.status === "stuck"}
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
          {story.chart === "weeks" && <StockChart r={r} />}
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
};
type Story = {
  headline: string;
  steps: StepText[];
  chart: "weeks" | "lots" | null;
};

// The one sentence and the next steps for this item, in Dana's words (D52, D53).
function storyFor(r: ItemResult): Story {
  const u = r.unit;
  const vendorName = r.vendorLabel.replace(/\s*\(.*\)$/, "");
  const p = r.plan;
  const { gapEnds, coveredBy } = gap(r);
  const late = r.incoming
    .filter((i) => i.late)
    .sort((a, b) => b.qty - a.qty)[0];
  const { action, actionSub } = actionFor(r); // the same words as the Monday screen (D70)
  const lands = r.earliestArrival ? day(r.earliestArrival) : "";
  const windowEnd = day(addDays(TODAY, 7 * r.lostWeeks.length - 1));
  // The window reached past lead + extra weeks to catch a booked order (D72): say which one.
  const bookedPast =
    r.coverWeeks !== null && r.lostWeeks.length > r.coverWeeks
      ? r.booked.map((b) => b.shipDate).at(-1)
      : undefined;
  // In time order: the gap no order can fix comes first, then what to do today (D70).
  const shortSteps = (): StepText[] => {
    if (!p) return [];
    const steps: StepText[] = [];
    if (p.missedBefore > 0) {
      steps.push({
        when: `${dayRange(r.runsOut!, addDays(gapEnds, -1))}, before any new order lands`,
        title: `Find ~${num(p.missedBefore)} ${unitFor(p.missedBefore, u)} elsewhere`,
        text: `About ${num(p.missedBefore)} ${unitFor(p.missedBefore, u)} of sales we can't cover. Buy from another supplier, or ask ${vendorName} to ship sooner.`,
        tone: "red",
      });
    }
    if (p.orderAtLeast > 0) {
      steps.push({
        when: "Today",
        title: `Order ${num(p.orderAtLeast)} ${u}`,
        text: `Lands ${lands}. Covers ${lands}–${windowEnd}, including ${weeks(r.extraWeeks)} extra in case it's late${
          bookedPast ? ` and the order booked for ${day(bookedPast)}` : ""
        }.`,
        tone: "plain",
      });
    } else if (coveredBy) {
      steps.push({
        when: "Today",
        title: "Nothing to order",
        text: `${coveredBy.ref} (${num(coveredBy.qty)} ${u}) lands ${day(coveredBy.lands)} and covers after that.`,
        tone: "plain",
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
          text: `${actionSub ?? late.ref}${late.blueTideDue ? `, was due ${day(late.blueTideDue)}` : ""}. Nobody knows when it lands, so the app doesn't count it.`,
          tone: "plain",
        },
        ...(p && p.missedBefore > 0
          ? [
              {
                when: "If it never comes",
                title:
                  p.orderAtLeast > 0
                    ? `Order ${num(p.orderAtLeast)} ${u} and find ~${num(p.missedBefore)} elsewhere`
                    : `Find ~${num(p.missedBefore)} ${u} elsewhere`,
                text: `A new order can't land before ${lands}. Until then, about ${num(p.missedBefore)} ${u} of sales would be missed.`,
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
          ? `The next order lands ${day(coveredBy.lands)}.`
          : r.earliestArrival! <= r.runsOut!
            ? `Order today and it lands ${day(r.earliestArrival!)}, in time.`
            : `A new order can't land until ${day(r.earliestArrival!)}.`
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
        ? ` ${num(allAtHarbor)} sit at Harbor, paying storage${expiredAtHarbor > 0 ? ` (${num(expiredAtHarbor)} of them expired)` : ""}.`
        : "";
    const onOrder = sum(r.incoming.map((i) => i.qty));
    const first: StepText = {
      when: "Today",
      title: "Don't order more",
      text: r.dead
        ? "Old-system or discontinued item."
        : r.demand.stopped
          ? `No sales since ${r.demand.lastSale ? dayYear(r.demand.lastSale) : "the start of the data"}.`
          : `${num(r.onHand)} ${u} is ${coverText(r)}. ${onOrder > 0 ? `${num(onOrder)} more on order.` : "Nothing is on order."}`,
      tone: "plain",
    };
    const second: StepText =
      under + soon > 0
        ? {
            when: "Before it expires",
            title: "Discount or dump it",
            text: `${under > 0 ? `${num(under)} ${u} have under 6 months left` : `${num(soon)} ${u} will have under 6 months left before they sell`}, so chefs won't pay full price.${
              r.expiresUnsold.qty > 0
                ? ` About ${num(r.expiresUnsold.qty)} won't sell before they expire.`
                : ""
            }${expired > 0 ? ` ${num(expired)} more already expired.` : ""}${harbor}`,
            tone: "orange",
          }
        : expired > 0
          ? {
              when: "Today",
              title: "Dump the expired stock",
              text: `${num(expired)} ${u} are past expiry and can't be sold.${harbor}`,
              tone: "orange",
            }
          : {
              when: "Soon",
              title: "Sell down the Harbor stock",
              text: `${num(atHarbor)} ${u} at Harbor, paying storage.`,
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
      ? "Old-system or discontinued item. The app never suggests ordering it."
      : r.demand.stopped
        ? `No sales since ${r.demand.lastSale ? dayYear(r.demand.lastSale) : "the start of the data"}, so the app doesn't suggest ordering it.`
        : r.leadWeeks === null
          ? "No lead time for this vendor, so the app can't plan an order."
          : okSentence(r),
    steps: [],
    chart: null,
  };
}

function Step({ when, title, text, tone }: StepText) {
  const style = {
    plain: "ring-neutral-300",
    red: "bg-red-50 ring-red-200 text-red-800",
    orange: "bg-orange-50 ring-orange-200 text-orange-900",
  }[tone];
  return (
    <div className={`rounded-xl px-4 py-3 ring-1 ${style}`}>
      <p className={`text-sm ${tone === "plain" ? "text-neutral-600" : ""}`}>
        {when}
      </p>
      <p className="text-xl font-semibold">{title}</p>
      <p
        className={`mt-1 text-base ${tone === "plain" ? "text-neutral-700" : ""}`}
      >
        {text}
      </p>
    </div>
  );
}

// Cases on the shelf at the start of each week, to the end of the planning window.
// From the week an order placed today lands, the bars are dashed: covered if Dana orders
// today (instead of showing a shortage she is about to fix). Red only when the shelf is empty.
function StockChart({ r }: { r: ItemResult }) {
  const ws = r.lostWeeks;
  const max = Math.max(1, ...ws.map((w) => w.startStock));
  const order = r.plan?.orderAtLeast ?? 0;
  const from = order > 0 && r.plan ? r.plan.arrivalWeek : ws.length; // first "if you order" week
  return (
    <div className="mt-5">
      <p className="text-sm text-neutral-600">
        {r.unit[0].toUpperCase() + r.unit.slice(1)} on the shelf at the start of
        each week
      </p>
      <div className="mt-2 flex h-36 items-end gap-1 border-b border-neutral-300 sm:gap-2">
        {ws.map((w, i) => {
          const ifOrdered = i >= from;
          return (
            <div
              key={w.start}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              {(w.arriving > 0 || i === from) && (
                <span className="text-[11px] font-medium text-navy-600">
                  +{num(i === from ? w.arriving + order : w.arriving)}
                </span>
              )}
              {!ifOrdered && (
                <span
                  className={`text-[11px] sm:text-xs ${w.startStock === 0 ? "font-medium text-red-700" : "text-neutral-700"}`}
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
                    ? "40px"
                    : `${Math.max(3, (w.startStock / max) * 100)}px`,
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
            className="min-w-0 flex-1 text-center text-[11px] leading-tight text-neutral-600 sm:text-xs"
          >
            {day(w.start)
              .split(" ")
              .map((x, j) => (
                <span key={j} className="block">
                  {x}
                </span>
              ))}
            {i < from && w.missed > 0 && (
              <span className="block font-medium text-red-700">
                −{num(w.missed)}
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-600">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-red-500" /> empty
          shelf
        </span>
        <span className="text-red-700">
          −N = sales we&apos;d miss that week
        </span>
        <span className="text-navy-600">+N = an order lands</span>
        {from < ws.length && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border-2 border-dashed border-navy-600" />{" "}
            covered if you order {num(order)} today (lands{" "}
            {day(r.earliestArrival!)})
          </span>
        )}
      </p>
    </div>
  );
}

// Each batch, oldest expiry first: what sells in time and what will expire (D36).
function LotChart({ r }: { r: ItemResult }) {
  const unsold = new Map(
    r.expiresUnsold.lots.map((l) => [`${l.location}|${l.lotNo}`, l.unsold]),
  );
  const lots = [...r.stock.sellable].sort((a, b) =>
    (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
  );
  const max = Math.max(1, ...lots.map((l) => l.qty));
  return (
    <div className="mt-5 space-y-3">
      <p className="text-sm text-neutral-600">
        {r.demand.weekly > 0
          ? "Each batch at our week-by-week sales forecast, oldest first"
          : "Each batch. With no sales, none of it sells before it expires."}
      </p>
      {lots.map((l) => {
        const lost = Math.round(unsold.get(`${l.location}|${l.lotNo}`) ?? 0);
        const sells = Math.round(l.qty) - lost;
        return (
          <div key={`${l.location}|${l.lotNo}`}>
            <div className="flex justify-between text-base">
              <span>
                {locationName(l.location)} · expires{" "}
                {l.expiryDate ? day(l.expiryDate) : "—"}
              </span>
              <span className="text-neutral-600">
                {num(l.qty)} {r.unit}
              </span>
            </div>
            <div
              className="mt-1 flex h-5 overflow-hidden rounded"
              style={{ width: `${(l.qty / max) * 100}%` }}
            >
              <div className="bg-navy-100" style={{ flex: sells }} />
              <div className="bg-red-500" style={{ flex: lost }} />
            </div>
            <p className="text-sm">
              {lost > 0 ? (
                <>
                  <span className="text-neutral-600">{num(sells)} sell</span> ·{" "}
                  <span className="font-medium text-red-700">
                    {num(lost)} expire
                  </span>
                </>
              ) : (
                <span className="text-neutral-600">
                  All {num(l.qty)} sell in time
                </span>
              )}
            </p>
          </div>
        );
      })}
      <p className="flex flex-wrap gap-x-4 text-sm text-neutral-600">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-navy-100" /> sells
          before it expires
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-red-500" />{" "}
          expires unsold
        </span>
      </p>
    </div>
  );
}

// "Dec 6" for one day, "Nov 30 – Dec 6" for a stretch.
const dayRange = (from: string, to: string) =>
  from >= to ? day(from) : `${day(from)} – ${day(to)}`;
// "1 case", "2 cases"; pounds stay "lb".
const unitFor = (n: number, unit: string) =>
  Math.round(n) === 1 && unit === "cases" ? "case" : unit;

// OK items: when stock alone isn't enough, the order already coming is what makes it fine,
// so the sentence says so (PAN-0507: 340 cases + 600 arriving Dec 28).
function okSentence(r: ItemResult): string {
  const coming = r.incoming
    .filter((i) => !i.late)
    .sort((a, b) => a.estimate.localeCompare(b.estimate));
  const lead = weeks(r.leadWeeks);
  const coverWeeks =
    r.demand.weekly > 0 ? r.onHand / r.demand.weekly : Infinity;
  if (coming.length && coverWeeks < (r.leadWeeks ?? 0)) {
    const total = sum(coming.map((i) => i.qty));
    return `No need to order. ${num(r.onHand)} ${r.unit} on hand plus ${num(total)} on the way (next lands ${day(coming[0].estimate)}) cover the next ${weeks(r.coverWeeks)}.`;
  }
  return `No need to order. ${num(r.onHand)} ${r.unit} is ${coverText(r)}, and a new order takes ${lead}.`;
}

// "about 36 weeks of sales" (or "more than a year of sales")
function coverText(r: ItemResult): string {
  const weeks =
    r.demand.weekly > 0 ? Math.round(r.onHand / r.demand.weekly) : null;
  if (weeks === null || weeks > 52) return "more than a year of sales";
  return `about ${weeks} ${weeks === 1 ? "week" : "weeks"} of sales`;
}

// The sums behind the steps (D39), as plain lines Dana can check on a calculator.
function mathLines(r: ItemResult): string[] {
  const p = r.plan;
  if (!p || !r.earliestArrival) return [];
  const landsOn = day(r.earliestArrival);
  const endOn = day(addDays(TODAY, 7 * r.lostWeeks.length - 1));
  const { coveredBy } = gap(r);
  const lines: string[] = [];
  if (p.missedBefore > 0) {
    if (p.leftAtArrival === 0 && p.expiringBefore === 0)
      lines.push(
        `Before ${landsOn}: ${num(p.salesBefore)} expected sales − ${num(r.onHand)} on hand − ${num(p.arrivingBefore)} arriving = ${num(p.missedBefore)} short.`,
      );
    else if (coveredBy)
      lines.push(
        `Out from ${day(r.runsOut!)} until ${coveredBy.ref} lands ${day(coveredBy.lands)}: about ${num(p.missedBefore)} short.`,
      );
  }
  if (p.orderAtLeast > 0 && p.simple)
    lines.push(
      `${landsOn}–${endOn}: ${num(p.salesAfter)} expected sales − ${num(p.leftAtArrival)} left by then − ${num(p.arrivingAfter)} arriving = order at least ${num(p.orderAtLeast)}.`,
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
    return <Tag tone="dark">Under 6 months</Tag>;
  const crosses = soon.get(key);
  if (crosses) return <Tag tone="light">Under 6 months by {day(crosses)}</Tag>;
  return null;
}

function WhatWeHave({ r }: { r: ItemResult }) {
  const soon = new Map(
    r.stuck.soonUnderSix.map((l) => [`${l.location}|${l.lotNo}`, l.crossesOn]),
  );
  const unsold = new Map(
    r.expiresUnsold.lots.map((l) => [`${l.location}|${l.lotNo}`, l.unsold]),
  );
  // Case items with a readable pack size also show pounds, for checking (no unit switch: D36).
  const lbPerCase = r.unit === "cases" ? parsePackSize(r.item.packSize) : null;
  const lots = [...r.stock.sellable, ...r.stock.expired].sort((a, b) =>
    (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
  );
  const atHarbor = sum(
    [...r.stock.sellable, ...r.stock.expired]
      .filter((l) => l.location === HARBOR)
      .map((l) => l.qty),
  );
  const places = new Set(r.stock.sellable.map((l) => l.location)).size;
  const expiredQty = sum(r.stock.expired.map((l) => l.qty));

  return (
    <Card
      title="What we have"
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
        <p className="text-sm text-neutral-600">No sellable stock.</p>
      ) : (
        <MiniTable
          head={["Where", "Qty", "Expires"]}
          rows={lots.map((l) => [
            <span key="w">
              {locationName(l.location)}
              <span className="block text-sm text-neutral-500">
                Lot {l.lotNo ?? "—"}
                {l.note && ` · ${l.note}`}
              </span>
            </span>,
            <span key="q">
              {num(l.qty)}
              <span className="block text-sm text-neutral-500">
                {money(l.value)}
              </span>
            </span>,
            <span key="e">
              <span className="whitespace-nowrap">
                {l.expiryDate ? dayYear(l.expiryDate) : "—"}
              </span>
              <span className="block">
                {lotTag(l.expiryDate, soon, `${l.location}|${l.lotNo}`)}
              </span>
              {unsold.get(`${l.location}|${l.lotNo}`) && (
                <span className="mt-1 block text-sm text-red-700">
                  ~{num(unsold.get(`${l.location}|${l.lotNo}`)!)} expire unsold
                </span>
              )}
            </span>,
          ])}
        />
      )}
      <ul className="mt-2 space-y-1 text-sm text-neutral-600">
        {r.stock.notCounted.map((n, i) => (
          <li key={i}>
            {locationName(n.location)}: {num(n.qty)} {r.unit} (not counted)
          </li>
        ))}
        {r.harborTooLong && (
          <li className="text-orange-800">
            {num(atHarbor)} {r.unit} at Harbor, paying storage.{" "}
            {r.harborTooLong.weeksOfCover !== null
              ? `${r.harborTooLong.weeksOfCover} weeks of stock; we need about ${r.coverWeeks}.`
              : "Not selling."}
          </li>
        )}
        {r.flags
          .filter((f) => !f.includes("listed twice"))
          .map((f) => (
            <li key={f} className="text-amber-800">
              Data issue: {f}
            </li>
          ))}
        {r.stock.notCounted.length === 0 && (
          <li>Nothing on hold or damaged.</li>
        )}
      </ul>
    </Card>
  );
}

// "33–98 a week over the next 4 weeks": the same numbers as the week table, not one average.
function sellRange(r: ItemResult): string {
  const ws = (r.lostWeeks.length ? r.lostWeeks : r.weeks).map((w) => w.planned);
  if (ws.length === 0) return `${num(r.demand.weekly)} a week`;
  const lo = Math.min(...ws);
  const hi = Math.max(...ws);
  return `${lo === hi ? num(lo) : `${num(lo)}–${num(hi)}`} a week, next ${ws.length} weeks`;
}

function WhatWeSell({ r }: { r: ItemResult }) {
  const d = r.demand;
  const planned = r.lostWeeks.map((w) => w.usual);
  const bookedWeeks = r.weeks.filter((w) => w.booked > 0);
  return (
    <Card title="What we sell" total={d.stopped ? "Not selling" : sellRange(r)}>
      {/* The two inputs, then the numbers we actually plan with, week by week (D38, D70). */}
      <ul className="space-y-1 text-sm">
        <li className="flex justify-between">
          <span>Last 8 weeks</span>
          <span>{num(d.recentAvg)} a week</span>
        </li>
        <li className="flex justify-between">
          <span className="inline-flex items-center gap-1">
            Same weeks last year
            <InfoTip
              text={`Last year: ${dayYear(d.lastYearFrom)} to ${dayYear(d.lastYearTo)}. Weeks with no sales are skipped (we were out of stock).`}
            />
          </span>
          <span>{num(d.lastYearAvg)} a week on average</span>
        </li>
        {!d.stopped && planned.length > 0 && (
          <li className="pt-1 text-neutral-700">
            Each week we plan for the higher of the two:{" "}
            <span className="font-medium text-navy-900">
              {planned.slice(0, 8).map(num).join(", ")}
              {planned.length > 8 ? ", …" : ""}
            </span>
          </li>
        )}
      </ul>
      {d.stopped && (
        <p className="mt-1 text-sm text-neutral-600">
          No sales in the last 8 weeks
          {d.lastSale ? ` (last sale ${dayYear(d.lastSale)})` : ""}.
        </p>
      )}

      <h3 className="mt-4 text-sm font-medium">Booked, not shipped yet</h3>
      {r.booked.length === 0 ? (
        <p className="text-sm text-neutral-600">None.</p>
      ) : (
        <>
          <MiniTable
            head={[
              "Week of",
              "Booked",
              <span key="p" className="inline-flex items-center gap-1">
                We plan for
                <InfoTip
                  text="The bigger of booked orders and usual sales, so nothing is counted twice."
                  alignRight
                />
              </span>,
            ]}
            rows={bookedWeeks.map((w) => [
              day(w.start),
              num(w.booked),
              num(w.planned),
            ])}
          />
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-sm text-navy-600">
              Show {r.booked.length} orders
            </summary>
            <MiniTable
              head={["Ships", "Customer", "Qty"]}
              rows={r.booked.map((b) => [
                day(b.shipDate),
                b.customer,
                num(b.qty),
              ])}
            />
          </details>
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
      title="What's coming"
      total={
        counted > 0
          ? `${num(counted)} ${r.unit} counted`
          : r.incoming.length
            ? "Nothing counted"
            : "Nothing on order"
      }
      sub={late > 0 ? `+${num(late)} late, not counted` : undefined}
    >
      {r.incoming.length === 0 && (
        <p className="text-sm text-neutral-600">Nothing on order.</p>
      )}
      <div className="space-y-3">
        {r.incoming.map((p) => (
          <div key={p.ref + p.ordered} className="text-sm">
            <p className="font-medium">
              {p.ref} · {num(p.qty)} {r.unit}
              {p.late && <Tag tone="amber">Late, arrival unknown</Tag>}
              {p.source === "phone" && <Tag tone="gray">You told the app</Tag>}
            </p>
            <ul className="mt-1 space-y-0.5 text-neutral-600">
              <li>Ordered {dayYear(p.ordered)}</li>
              <li>
                Our estimate: {dayYear(p.estimate)} (ordered + {r.leadWeeks}{" "}
                weeks)
              </li>
              <li className={p.late ? "text-amber-800" : "text-neutral-600"}>
                {p.late
                  ? "Not counted: arrival unknown"
                  : `Counted from ${day(p.estimate)}`}
              </li>
              {p.blueTideDue && (
                <li className="inline-flex items-center gap-1">
                  BlueTide date: {dayYear(p.blueTideDue)}
                  <InfoTip text={INFO.wasDue} alignRight />
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
      {r.flags
        .filter((f) => f.includes("listed twice"))
        .map((f) => (
          <p key={f} className="mt-2 text-sm text-neutral-600">
            {f}
          </p>
        ))}
    </Card>
  );
}

function WeekByWeek({ r }: { r: ItemResult }) {
  const weeks = r.lostWeeks;
  const anyExpiring = weeks.some((w) => w.expiring > 0);
  const from =
    (r.plan?.orderAtLeast ?? 0) > 0 && r.plan
      ? r.plan.arrivalWeek
      : weeks.length;
  return (
    <Card
      title="Show the math"
      total={`Week by week, next ${weeks.length} weeks`}
    >
      {mathLines(r).length > 0 && (
        <ul className="mb-2 list-disc space-y-1 pl-5 text-base text-neutral-800">
          {mathLines(r).map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
      {/* On a phone, Booked is hidden and the first number is "We plan for", so columns don't run together. */}
      <table className="w-full text-base">
        <thead>
          <tr className="border-b border-neutral-200 text-left align-bottom text-sm text-neutral-600">
            <th className="py-1 pr-3">Week of</th>
            <th className="pr-3">
              <span className="sm:hidden">We plan for</span>
              <span className="hidden sm:inline">Expected sales</span>
            </th>
            <th className="hidden pr-3 sm:table-cell">Booked</th>
            <th className="hidden pr-3 sm:table-cell">We plan for</th>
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
              className={`border-b border-neutral-100 ${i >= from ? "text-neutral-500" : ""}`}
            >
              <td className="whitespace-nowrap py-1 pr-3">{day(w.start)}</td>
              {/* Phone: the planned number, so stock left adds up without the hidden columns. */}
              <td className="pr-3">
                <span className="sm:hidden">{num(w.planned)}</span>
                <span className="hidden sm:inline">{num(w.usual)}</span>
              </td>
              <td className="hidden pr-3 sm:table-cell">
                {w.booked ? num(w.booked) : "—"}
              </td>
              <td
                className={`hidden pr-3 sm:table-cell ${w.planned > w.usual ? "font-medium" : ""}`}
              >
                {num(w.planned)}
              </td>
              <td className="pr-3">{w.arriving ? num(w.arriving) : "—"}</td>
              {anyExpiring && (
                <td className="hidden pr-3 sm:table-cell">
                  {w.expiring ? num(w.expiring) : "—"}
                </td>
              )}
              {i >= from ? (
                <td colSpan={2} className="text-sm text-navy-600">
                  covered if you order today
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
      <p className="mt-2 text-sm text-neutral-600">
        Expected sales use the higher of the last 8 weeks and the same week last
        year. We plan for the bigger of that and booked orders.
        &ldquo;Short&rdquo; is sales we&apos;d miss that week.
      </p>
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
  children,
}: {
  title: string;
  total: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group border-b border-neutral-200 last:border-0">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 px-5 py-3 hover:bg-navy-50">
        <span className="font-semibold text-navy-800">
          <span className="mr-2 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
          {title}
        </span>
        <span className="text-right text-neutral-700">
          {total}
          {sub && <span className="block text-sm text-neutral-500">{sub}</span>}
        </span>
      </summary>
      <div className="px-5 pb-4">{children}</div>
    </details>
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
        <tr className="border-b border-neutral-200 text-left text-sm text-neutral-600">
          {head.map((h, i) => (
            <th key={i} className="py-1 font-medium">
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
