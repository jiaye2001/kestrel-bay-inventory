// The item page's "Sales" section: the recent average, the planning window and booked orders.
import type { ItemResult } from "@/model/calc";
import { RECENT_WEEKS } from "@/model/config";
import { day, dayYear, num, weeks } from "@/views/shared/format";
import { ShowMore } from "@/views/shared/slide-open";
import { Card, MiniTable } from "./parts";
import { unitFor } from "./wording";

// "Expect 33–98 cases a week": the same numbers as the week table, not one average.
// "Expect" and the unit make it read as a forecast, not a guess (D117).
function sellRange(r: ItemResult): string {
  const ws = (r.lostWeeks.length ? r.lostWeeks : r.weeks).map((w) => w.planned);
  if (ws.length === 0) return `${num(r.demand.weekly)} a week`;
  const lo = Math.min(...ws);
  const hi = Math.max(...ws);
  return `Plan: ${lo === hi ? num(lo) : `${num(lo)}–${num(hi)}`} ${unitFor(hi, r.unit)} a week`;
}

export function WhatWeSell({ r }: { r: ItemResult }) {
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
        {/* No Forecast line here: the rule sits under the Show the math table, next to its
            numbers, so it isn't said twice (D177). */}
        {!d.stopped && planned.length > 0 && r.leadWeeks !== null && (
          <>
            <dt className="text-neutral-700">Planning window</dt>
            <dd className="text-neutral-800">
              {/* The rule, then why it is longer when a booked order ships after it (D72, D161, D202). */}
              {weeks(planned.length)} (lead time {weeks(r.leadWeeks)} + extra
              stock {weeks(r.extraWeeks)}
              {planned.length > r.leadWeeks + (r.extraWeeks ?? 0)
                ? ` = ${weeks(r.leadWeeks + (r.extraWeeks ?? 0))}; plus ${weeks(planned.length - r.leadWeeks - (r.extraWeeks ?? 0))} to cover a booked order shipping ${day(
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
