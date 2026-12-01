// View: the item page ("click in and see why"). It only draws what the controller
// (app/item/[code]/page.tsx) already calculated: what we have, what we sell, what's
// coming, and the math behind the Monday screen.
import Link from "next/link";
import HandledForm from "./handled-form";
import HandledNotes from "./handled-notes";
import InfoTip from "./info-tip";
import ItemSearch, { type SearchItem } from "./item-search";
import { addDays, addMonths, locationName, parsePackSize, type ItemResult } from "@/model/calc";
import { HARBOR, SIX_MONTH_LINE_MONTHS, TODAY } from "@/model/config";

// Whole units everywhere, so Dana can check the math on a calculator (D30).
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const day = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dayYear = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const weeks = (n: number | null) => `${n} ${n === 1 ? "week" : "weeks"}`; // "1 week", not "1 weeks"

const STATUS = {
  order: { label: "Act now", style: "bg-red-50 text-red-800 ring-red-200" },
  late: { label: "Depends on a late shipment", style: "bg-amber-50 text-amber-800 ring-amber-200" },
  stuck: { label: "Stuck with", style: "bg-orange-50 text-orange-800 ring-orange-200" },
  ok: { label: "OK", style: "bg-green-50 text-green-800 ring-green-200" },
};

const INFO = {
  runsOut: "The day we run out at our usual weekly sales, counting stock in New Bedford, Providence and Harbor.",
  arrives: "Today plus how long this vendor really takes.",
  orderAtLeast:
    "The least to order today so we don't run out once it lands, including extra stock in case it's late. You may order more, like a full container.",
  wasDue:
    "The vendor's original promised date in BlueTide. It isn't updated when a shipment slips, so the app doesn't use it for planning.",
};

type Contact = { phone: string | null; email: string | null } | null;

export default function ItemPage({ r, items, contact }: { r: ItemResult; items: SearchItem[]; contact: Contact }) {
  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="text-base text-navy-100 hover:underline">
            ← Back to Monday screen
          </Link>
          <ItemSearch items={items} />
          <span className="text-sm text-navy-100">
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
      <main className="mx-auto max-w-7xl px-4 py-4">
        <Detail r={r} contact={contact} />
      </main>
    </div>
  );
}

function Detail({ r, contact }: { r: ItemResult; contact: Contact }) {
  const status = STATUS[r.status];
  const late = r.incoming.filter((i) => i.late);
  const canOrder = !r.dead && r.leadWeeks !== null && !r.demand.stopped;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {r.item.code} <span className="font-normal text-neutral-600">· {r.item.description}</span>
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
            <span className={`rounded-md px-2 py-0.5 ring-1 ${status.style}`}>{status.label}</span>
            {r.vendorLabel}
            {r.leadWeeks !== null && ` · lead time ${weeks(r.leadWeeks)} + ${weeks(r.extraWeeks)} extra`}
          </p>
          {contact && (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-600">
              {contact.phone && (
                <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="text-navy-600 hover:underline">
                  Call {contact.phone}
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="text-navy-600 hover:underline">
                  Email {contact.email}
                </a>
              )}
            </p>
          )}
        </div>
        <HandledForm
          code={r.item.code}
          unit={r.unit}
          leadWeeks={r.leadWeeks ?? 0}
          vendor={r.vendorLabel}
          today={TODAY}
          weekly={r.demand.weekly}
          phoneOrders={r.incoming.filter((i) => i.source === "phone").map((i) => ({ qty: i.qty, ordered: i.ordered }))}
          canOrder={!r.dead && r.leadWeeks !== null}
          alreadyHandled={r.handled}
        />
      </div>

      <HandledNotes r={r} />

      {(r.stuckValue > 0 || r.harborTooLong) && <StuckSummary r={r} />}

      {/* Three key numbers first, then one line of math (D30). */}
      <section className="mt-4 rounded-lg bg-white p-4 ring-1 ring-neutral-200">
        {canOrder && r.shortBy === 0 ? (
          // Not short: one sentence instead of three big numbers (D37).
          <p className="text-base">
            <b>No need to order.</b> {num(r.onHand)} {r.unit} is {coverText(r)}. A new order takes {r.leadWeeks}{" "}
            weeks.
          </p>
        ) : canOrder ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <KeyNumber
                label="Runs out"
                value={r.runsOut ? day(r.runsOut) : `Lasts past ${day(addDays(TODAY, 7 * r.coverWeeks!))}`}
                sub={late.length ? "without the late order" : undefined}
                info={INFO.runsOut}
              />
              <KeyNumber label="New order arrives" value={day(r.earliestArrival!)} sub="if ordered today" info={INFO.arrives} />
              <KeyNumber
                label="Order at least"
                value={r.plan && r.plan.orderAtLeast > 0 ? `${num(r.plan.orderAtLeast)} ${r.unit}` : "No order needed"}
                sub={
                  r.plan && r.plan.orderAtLeast > 0
                    ? `incl. ${weeks(r.extraWeeks)} extra`
                    : "nothing ordered today lands in time"
                }
                info={INFO.orderAtLeast}
              />
            </div>
            <OrderMath r={r} />
            {late.length > 0 && (
              <p className="mt-2 text-sm text-amber-800">
                Not counting late {late.map((l) => `${l.ref} (${num(l.qty)} ${r.unit})`).join(", ")}, arrival unknown.
                {r.shortByWithLate === 0 && " If it arrives, it covers the gap."}
              </p>
            )}
          </>
        ) : (
          <p className="text-base">
            {r.dead
              ? "Old-system or discontinued item: the app never suggests ordering it."
              : r.demand.stopped
                ? `No sales since ${r.demand.lastSale ? dayYear(r.demand.lastSale) : "the start of the data"}, so the app doesn't suggest ordering it.`
                : "No lead time for this vendor, so the app can't plan an order."}
          </p>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <WhatWeHave r={r} />
        <WhatWeSell r={r} />
        <WhatsComing r={r} />
      </div>

      {r.lostWeeks.length > 0 && <WeekByWeek r={r} />}
    </>
  );
}

// "about 36 weeks of sales" (or "more than a year of sales")
function coverText(r: ItemResult): string {
  const weeks = r.demand.weekly > 0 ? Math.round(r.onHand / r.demand.weekly) : null;
  if (weeks === null || weeks > 52) return "more than a year of sales";
  return `about ${weeks} ${weeks === 1 ? "week" : "weeks"} of sales`;
}

// Why this item is on "Stuck with", in three numbers (same columns as the Monday screen).
function StuckSummary({ r }: { r: ItemResult }) {
  const under = sum(r.stuck.underSix.map((l) => l.qty));
  const soon = sum(r.stuck.soonUnderSix.map((l) => l.unsold));
  const expired = sum(r.stuck.expired.map((l) => l.qty));
  const atHarbor = sum(r.stock.sellable.filter((l) => l.location === HARBOR).map((l) => l.qty));
  return (
    <section className="mt-4 rounded-lg bg-white p-4 ring-1 ring-orange-200">
      <div className="grid gap-3 sm:grid-cols-3">
        <KeyNumber
          label="Stuck with"
          value={money(r.stuckValue)}
          sub={
            r.expiresUnsold.qty > 0
              ? `~${num(Math.max(0, under + soon - r.expiresUnsold.qty))} should sell, at a discount · ~${num(r.expiresUnsold.qty)} (${money(r.expiresUnsold.value)}) will expire`
              : "what we paid"
          }
          subTone={r.expiresUnsold.qty > 0 ? "red" : undefined}
          info="What we paid for these cases. The second line is what will expire before it sells at our usual pace, oldest first: money lost unless we discount."
        />
        <KeyNumber
          label="Expiry problem"
          value={under ? `${num(under)} ${r.unit}` : soon ? `${num(soon)} ${r.unit}` : `${num(expired)} ${r.unit}`}
          sub={under ? "under 6 months left" : soon ? "will be under 6 months before they sell" : "already expired"}
          info="Customers won't buy frozen with less than 6 months left."
        />
        <KeyNumber
          label="At Harbor"
          value={atHarbor ? `${num(atHarbor)} ${r.unit}` : "None"}
          sub={
            r.harborTooLong
              ? r.harborTooLong.weeksOfCover !== null
                ? `${r.harborTooLong.weeksOfCover} weeks of stock; we need about ${r.coverWeeks}`
                : "not selling"
              : atHarbor
                ? "paying storage"
                : undefined
          }
          info="Harbor Cold Storage charges by the pallet every month."
        />
      </div>
    </section>
  );
}

// The two numbers behind the key numbers (D39), as plain sums Dana can check:
// what a new order can't fix (before it lands), and the least to order.
function OrderMath({ r }: { r: ItemResult }) {
  const p = r.plan;
  if (!p) return null;
  const landsOn = day(r.earliestArrival!);
  const endOn = day(addDays(TODAY, 7 * r.lostWeeks.length - 1));
  const bridge = r.incoming
    .filter((i) => !i.late && r.runsOut && i.estimate > r.runsOut && i.estimate < r.earliestArrival!)
    .sort((a, b) => a.estimate.localeCompare(b.estimate))[0];
  // The sums, shown only when Dana asks for them (D48).
  const mathBefore =
    p.missedBefore > 0
      ? p.leftAtArrival === 0 && p.expiringBefore === 0
        ? `Before ${landsOn}: ${num(p.salesBefore)} expected sales − ${num(r.onHand)} on hand − ${num(p.arrivingBefore)} arriving = ${num(p.missedBefore)} short.`
        : bridge
          ? `Out from ${day(r.runsOut!)} until ${bridge.ref} lands ${day(bridge.estimate)}: about ${num(p.missedBefore)} short.`
          : null
      : null;
  const mathAfter =
    p.orderAtLeast > 0 && p.simple
      ? `${landsOn}–${endOn}: ${num(p.salesAfter)} expected sales − ${num(p.leftAtArrival)} left by then − ${num(p.arrivingAfter)} arriving = order at least ${num(p.orderAtLeast)}.`
      : `${landsOn}–${endOn} includes ${weeks(r.extraWeeks)} extra in case the order is late.`;

  // Two plain lines first; the math is one click away (D48).
  return (
    <div className="mt-3 space-y-1 rounded-md bg-navy-50 px-3 py-2 text-base text-navy-900">
      {p.missedBefore > 0 && (
        <p>
          <b className="text-red-700">
            ⚠ About {num(p.missedBefore)} {r.unit} short before {landsOn}.
          </b>{" "}
          No order lands in time: find a bridge.
        </p>
      )}
      <p>
        {p.orderAtLeast > 0 ? (
          <>
            <b>
              Order at least {num(p.orderAtLeast)} {r.unit}
            </b>{" "}
            to cover {landsOn}–{endOn}.
          </>
        ) : (
          <>
            <b>No new order needed</b>: what&apos;s already coming covers {landsOn}–{endOn}.
          </>
        )}
      </p>
      <details className="pt-1 text-base">
        <summary className="cursor-pointer text-navy-600">Show the math</summary>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-neutral-800">
          {mathBefore && <li>{mathBefore}</li>}
          <li>{mathAfter}</li>
          {p.missedBefore > 0 && <li>A bridge means another supplier, or asking the vendor to move up a PO.</li>}
        </ul>
      </details>
    </div>
  );
}

function lotTag(expiry: string | null, soon: Map<string, string>, key: string) {
  if (!expiry) return null;
  if (expiry < TODAY) return <Tag tone="gray">Expired</Tag>;
  if (expiry < addMonths(TODAY, SIX_MONTH_LINE_MONTHS)) return <Tag tone="dark">Under 6 months</Tag>;
  const crosses = soon.get(key);
  if (crosses) return <Tag tone="light">Under 6 months by {day(crosses)}</Tag>;
  return null;
}

function WhatWeHave({ r }: { r: ItemResult }) {
  const soon = new Map(r.stuck.soonUnderSix.map((l) => [`${l.location}|${l.lotNo}`, l.crossesOn]));
  const unsold = new Map(r.expiresUnsold.lots.map((l) => [`${l.location}|${l.lotNo}`, l.unsold]));
  // Case items with a readable pack size also show pounds, for checking (no unit switch: D36).
  const lbPerCase = r.unit === "cases" ? parsePackSize(r.item.packSize) : null;
  const lots = [...r.stock.sellable, ...r.stock.expired].sort((a, b) =>
    (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
  );
  const atHarbor = sum(r.stock.sellable.filter((l) => l.location === HARBOR).map((l) => l.qty));

  return (
    <Card
      title="What we have"
      total={`${num(r.onHand)} ${r.unit}`}
      sub={lbPerCase && r.onHand > 0 ? `≈ ${num(r.onHand * lbPerCase)} lb (${lbPerCase} lb a case)` : undefined}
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
              <span className="block text-sm text-neutral-500">{money(l.value)}</span>
            </span>,
            <span key="e">
              <span className="whitespace-nowrap">{l.expiryDate ? dayYear(l.expiryDate) : "—"}</span>
              <span className="block">{lotTag(l.expiryDate, soon, `${l.location}|${l.lotNo}`)}</span>
              {unsold.get(`${l.location}|${l.lotNo}`) && (
                <span className="mt-1 block text-sm text-red-700">~{num(unsold.get(`${l.location}|${l.lotNo}`)!)} expire unsold</span>
              )}
            </span>,
          ])}
        />
      )}
      <ul className="mt-2 space-y-1 text-sm text-neutral-600">
        {r.stock.expired.length > 0 && <li>Expired lots aren&apos;t counted in {num(r.onHand)}.</li>}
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
        {r.stock.notCounted.length === 0 && <li>Nothing on hold or damaged.</li>}
      </ul>
    </Card>
  );
}

function WhatWeSell({ r }: { r: ItemResult }) {
  const d = r.demand;
  const recentWins = Math.round(d.recentAvg) >= Math.round(d.lastYearAvg);
  const bookedWeeks = r.weeks.filter((w) => w.booked > 0);
  return (
    <Card title="What we sell" total={d.stopped ? "Not selling" : `${num(d.weekly)} a week`}>
      <ul className="space-y-1 text-sm">
        <li className={`flex justify-between ${recentWins && !d.stopped ? "font-medium" : ""}`}>
          <span>Last 8 weeks</span>
          <span>
            {num(d.recentAvg)} a week{recentWins && !d.stopped && " ✓"}
          </span>
        </li>
        <li className={`flex justify-between ${!recentWins && !d.stopped ? "font-medium" : ""}`}>
          <span className="inline-flex items-center gap-1">
            Same weeks last year
            <InfoTip
              text={`We use the higher of the two, so a slow October doesn't hide the holidays. Last year: ${dayYear(d.lastYearFrom)} to ${dayYear(d.lastYearTo)}. Weeks with no sales are skipped (we were out of stock).`}
            />
          </span>
          <span>
            {num(d.lastYearAvg)} a week{!recentWins && !d.stopped && " ✓"}
          </span>
        </li>
      </ul>
      {d.stopped && (
        <p className="mt-1 text-sm text-neutral-600">
          No sales in the last 8 weeks{d.lastSale ? ` (last sale ${dayYear(d.lastSale)})` : ""}.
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
                <InfoTip text="The bigger of booked orders and usual sales, so nothing is counted twice." alignRight />
              </span>,
            ]}
            rows={bookedWeeks.map((w) => [day(w.start), num(w.booked), num(w.planned)])}
          />
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-sm text-navy-600">Show {r.booked.length} orders</summary>
            <MiniTable
              head={["Ships", "Customer", "Qty"]}
              rows={r.booked.map((b) => [day(b.shipDate), b.customer, num(b.qty)])}
            />
          </details>
        </>
      )}
    </Card>
  );
}

function WhatsComing({ r }: { r: ItemResult }) {
  const total = sum(r.incoming.map((i) => i.qty));
  return (
    <Card title="What's coming" total={`${num(total)} ${r.unit}`}>
      {r.incoming.length === 0 && <p className="text-sm text-neutral-600">Nothing on order.</p>}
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
                Our estimate: {dayYear(p.estimate)} (ordered + {r.leadWeeks} weeks)
              </li>
              <li className={p.late ? "text-amber-800" : "text-neutral-600"}>
                {p.late ? "Not counted: arrival unknown" : `Counted from ${day(p.estimate)}`}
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
  return (
    <details className="mt-4 rounded-lg bg-white p-4 ring-1 ring-neutral-200">
      <summary className="cursor-pointer text-base font-medium text-navy-800">
        Week by week (next {weeks.length} weeks)
      </summary>
      {/* On a phone, Booked is hidden and the first number is "We plan for", so columns don't run together. */}
      <table className="mt-3 w-full text-base">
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
            {anyExpiring && <th className="hidden pr-3 sm:table-cell">Expiring</th>}
            <th className="pr-3">Short</th>
            <th>Stock left</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.start} className="border-b border-neutral-100">
              <td className="whitespace-nowrap py-1 pr-3">{day(w.start)}</td>
              {/* Phone: the planned number, so stock left adds up without the hidden columns. */}
              <td className="pr-3">
                <span className="sm:hidden">{num(w.planned)}</span>
                <span className="hidden sm:inline">{num(w.usual)}</span>
              </td>
              <td className="hidden pr-3 sm:table-cell">{w.booked ? num(w.booked) : "—"}</td>
              <td className={`hidden pr-3 sm:table-cell ${w.planned > w.usual ? "font-medium" : ""}`}>{num(w.planned)}</td>
              <td className="pr-3">{w.arriving ? num(w.arriving) : "—"}</td>
              {anyExpiring && <td className="hidden pr-3 sm:table-cell">{w.expiring ? num(w.expiring) : "—"}</td>}
              <td className={`pr-3 ${w.missed > 0 ? "font-medium text-red-700" : ""}`}>{w.missed > 0 ? num(w.missed) : "—"}</td>
              <td>{num(w.endStock)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-neutral-600">
        Expected sales use the higher of the last 8 weeks and the same week last year. We plan for the bigger of that and
        booked orders. &ldquo;Short&rdquo; is sales we&apos;d miss that week.
      </p>
    </details>
  );
}

function KeyNumber({
  label,
  value,
  sub,
  info,
  subTone,
}: {
  label: string;
  value: string;
  sub?: string;
  info: string;
  subTone?: "red";
}) {
  return (
    <div className="rounded-lg bg-neutral-50 px-4 py-3">
      <p className="inline-flex items-center gap-1 text-sm text-neutral-600">
        {label}
        <InfoTip text={info} />
      </p>
      <p className="text-2xl font-semibold text-navy-900">{value}</p>
      {sub && <p className={`text-sm ${subTone === "red" ? "font-medium text-red-700" : "text-neutral-600"}`}>{sub}</p>}
    </div>
  );
}

function Tag({ tone, children }: { tone: "gray" | "dark" | "light" | "amber"; children: React.ReactNode }) {
  const style = {
    gray: "bg-neutral-100 text-neutral-700 ring-neutral-300",
    dark: "bg-orange-50 text-orange-800 ring-orange-300",
    light: "bg-amber-50 text-orange-600 ring-orange-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
  }[tone];
  return <span className={`ml-2 inline-block rounded px-1.5 py-0.5 text-sm font-normal ring-1 ${style}`}>{children}</span>;
}

function Card({ title, total, sub, children }: { title: string; total: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg bg-white p-4 ring-1 ring-neutral-200">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-semibold text-navy-800">{title}</h2>
        <span className="text-right font-semibold">
          {total}
          {sub && <span className="block text-sm font-normal text-neutral-600">{sub}</span>}
        </span>
      </div>
      {children}
    </section>
  );
}

function MiniTable({ head, rows }: { head: React.ReactNode[]; rows: React.ReactNode[][] }) {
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
