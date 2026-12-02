// The weekly stock bars on the item page: cases on the shelf at the start of each week.
import type { ItemResult } from "@/model/calc";
import { day, num } from "@/views/shared/format";
import { firstCoveredWeek } from "./wording";

// Cases on the shelf at the start of each week, to the end of the planning window.
// From the week an order placed today lands, the bars are dashed: covered if Dana orders
// today (instead of showing a shortage she is about to fix). Red only when the shelf is empty.
export function StockChart({ r, first }: { r: ItemResult; first?: boolean }) {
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
