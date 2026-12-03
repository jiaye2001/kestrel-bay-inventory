// The item page's "Show the math" section: the sums behind the steps and the week-by-week table.
import {
  type ItemResult,
  addDays,
  daysBetween,
  gapFor,
  locationName,
  salesUntil,
} from "@/model/calc";
import { RECENT_WEEKS, TODAY } from "@/model/config";
import { day, num, weeks } from "@/views/shared/format";
import { Card } from "./parts";
import { firstCoveredWeek } from "./wording";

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

export function WeekByWeek({ r }: { r: ItemResult }) {
  const weeks = r.lostWeeks;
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
        <table className="w-full min-w-[44rem] text-base">
          <thead>
            <tr className="border-b border-neutral-300 text-left align-bottom text-base font-semibold [&>th]:py-1 text-neutral-800">
              <th className="pr-3">Week of</th>
              <th className="pr-3">Last year</th>
              <th className="pr-3">Forecast</th>
              <th className="pr-3">Booked</th>
              <th className="pr-3">Plan</th>
              <th className="pr-3">Arriving</th>
              {/* Always shown, so every item has the same columns (D175). */}
              <th className="pr-3">Expiring</th>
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
                <td className="whitespace-nowrap py-1.5 pr-3">
                  {day(w.start)}
                </td>
                <td className="pr-3">
                  {(r.demand.lastYearByWeek[i] ?? 0) > 0
                    ? num(r.demand.lastYearByWeek[i])
                    : "–"}
                </td>
                <td className="pr-3">{num(w.usual)}</td>
                <td className="pr-3">{w.booked ? num(w.booked) : "—"}</td>
                <td className="pr-3 font-semibold">{num(w.planned)}</td>
                <td className="pr-3">{w.arriving ? num(w.arriving) : "—"}</td>
                <td className="pr-3">{w.expiring ? num(w.expiring) : "—"}</td>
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
      {/* A key under the table, like the notes at the foot of a menu: term, then a few words
          (D167). Two columns on a laptop, one on a phone. */}
      <dl className="mt-3 grid gap-x-6 gap-y-0.5 border-t border-neutral-100 pt-2 text-sm text-neutral-600 sm:grid-cols-2">
        {[
          [
            "Last year",
            "same week a year ago (– = no sales; last year's average used)",
          ],
          [
            "Forecast",
            r.demand.stopped
              ? "0: no sales in the last 8 weeks"
              : `larger of ${RECENT_WEEKS}-week avg (${num(r.demand.recentAvg)}) and Last year`,
          ],
          ["Booked", "customer orders not yet shipped"],
          ["Plan", "larger of Forecast and Booked"],
          ["Arriving", "due that week; late orders not counted"],
          ["Expiring", "unsold stock reaching its expiry date"],
          ["Short", "sales missed, shelf empty"],
          ["Stock left", "on the shelf at week's end"],
        ].map(([term, def]) => (
          <div key={term}>
            <dt className="inline font-medium text-neutral-800">{term}</dt>
            <dd className="inline"> = {def}</dd>
          </div>
        ))}
      </dl>
      <ToExpiry r={r} />
    </Card>
  );
}

// The table above stops at the planning window, but the lot chart's "N sell" numbers run to
// each lot's expiry date. This carries the same weekly forecast on to those dates, one row
// per lot, so each number can be added up by hand (D206). Part weeks count only the days
// before the expiry date, as the lot chart does.
function ToExpiry({ r }: { r: ItemResult }) {
  if (r.demand.stopped || r.expiresUnsold.qty <= 0) return null;
  const f = r.expiryForecast;
  const tableEnd = addDays(TODAY, 7 * r.lostWeeks.length);
  const lots = r.stock.sellable
    .filter((l) => l.expiryDate && l.expiryDate > tableEnd)
    .sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!));
  if (lots.length === 0) return null;
  // "43 + 50 + 13 (2 of 7 days at 45)": the forecast for each week (or part of one) between
  // two dates.
  const pieces = (from: string, to: string) => {
    const a = daysBetween(TODAY, from);
    const b = daysBetween(TODAY, to);
    const out: React.ReactNode[] = [];
    for (let w = Math.floor(a / 7); w * 7 < b; w++) {
      const q = f[w] ?? f.at(-1) ?? 0;
      const used = Math.min(b, w * 7 + 7) - Math.max(a, w * 7);
      // A part week shows the cases it adds first, so the row adds up: "13 (2 of 7 days at 45)".
      // The cases to add stand out; the note on a part week is small and gray (D206).
      if (used > 0)
        out.push(
          <span key={w}>
            {out.length > 0 && " + "}
            <span className="font-semibold text-navy-900">
              {num(used === 7 ? q : Math.round((q * used) / 7))}
            </span>
            {used < 7 && (
              <span className="text-xs text-neutral-500">
                {" "}
                ({used} of 7 days at {num(q)})
              </span>
            )}
          </span>,
        );
    }
    return out;
  };
  const rows: {
    to: string;
    what: string;
    added: React.ReactNode;
    total: number;
  }[] = [
    {
      to: day(addDays(tableEnd, -1)),
      what: "end of the table above",
      added: `Forecast column, ${day(TODAY)} – ${day(addDays(tableEnd, -1))}`,
      total: Math.round(salesUntil(f, TODAY, tableEnd)),
    },
  ];
  let from = tableEnd;
  for (const date of [...new Set(lots.map((l) => l.expiryDate!))]) {
    const here = lots.filter((l) => l.expiryDate === date);
    rows.push({
      to: day(date),
      what: here
        .map(
          (l) =>
            `${num(l.qty)} ${r.unit} at ${locationName(l.location)} expire`,
        )
        .join("; "),
      added: (
        <>
          {day(from)} – {day(addDays(date, -1))}: {pieces(from, date)}
        </>
      ),
      total: Math.round(salesUntil(f, TODAY, date)),
    });
    from = date;
  }
  return (
    <div className="mt-5 border-t border-neutral-100 pt-3">
      <p className="text-sm font-medium text-neutral-800">
        Expected sales up to each lot&apos;s expiry date
      </p>
      <p className="text-sm text-neutral-600">
        The same weekly forecast, carried past the table; a part week counts
        only the days before the expiry date.
      </p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-800 [&>th]:py-1">
              <th className="pr-4 font-semibold">Up to</th>
              <th className="pr-4 font-semibold">Weeks added (forecast)</th>
              <th className="whitespace-nowrap font-semibold">
                Sales from today
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.to}
                className="border-b border-neutral-100 align-top"
              >
                <td className="py-1.5 pr-4">
                  <span className="font-medium">{row.to}</span>
                  <span className="block text-neutral-600">{row.what}</span>
                </td>
                <td className="py-1.5 pr-4 text-neutral-700">{row.added}</td>
                <td className="py-1.5 font-semibold">{num(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
