// The per-lot bars on a Stock to clear item page: what sells in time and what will expire.
import { type ItemResult, locationName } from "@/model/calc";
import { day, dayYear, num } from "@/views/shared/format";
import { lotKey } from "@/views/rows/wording";

// Each batch, oldest expiry first (calc.ts sorts them): what sells in time and what will expire (D36).
export function LotChart({ r }: { r: ItemResult }) {
  const unsold = new Map(
    r.expiresUnsold.lots.map((l) => [lotKey(l), l.unsold]),
  );
  const lots = r.stock.sellable;
  // Expired lots too, first (they're the oldest), as a full red bar: still on the books
  // and, at Harbor, still paying storage (D172).
  const expired = [...r.stock.expired].sort((a, b) =>
    (a.expiryDate ?? "").localeCompare(b.expiryDate ?? ""),
  );
  return (
    <div className="mt-5 space-y-3">
      <p className="text-sm text-neutral-700">
        {lots.length === 0
          ? "Each lot"
          : r.demand.weekly > 0
            ? "Each lot at the weekly forecast, oldest first"
            : "Each lot. No sales, so none sells before it expires."}
      </p>
      {expired.map((l) => (
        <div key={`x-${lotKey(l)}`}>
          <div className="flex justify-between text-base">
            <span>
              {locationName(l.location)} · expired{" "}
              {l.expiryDate ? dayYear(l.expiryDate) : "—"}
            </span>
            <span className="text-neutral-700">
              {num(l.qty)} {r.unit}
            </span>
          </div>
          <div className="mt-1 h-5 w-full overflow-hidden rounded bg-red-300 ring-1 ring-neutral-300" />
          <p className="mt-1.5 text-sm font-medium text-red-700">
            All {num(l.qty)} expired
          </p>
        </div>
      ))}
      {lots.map((l, i) => {
        const lost = Math.round(unsold.get(lotKey(l)) ?? 0);
        const sells = Math.round(l.qty) - lost;
        // The math behind "N sell", under the lot it explains (D183): expected sales up to
        // this lot's expiry, minus what the older lots take first. Shown only when it adds up.
        const older = lots
          .slice(0, i)
          .reduce(
            (t, o) =>
              t + Math.round(o.qty) - Math.round(unsold.get(lotKey(o)) ?? 0),
            0,
          );
        const byExpiry = r.salesByExpiry.find(
          (s) => s.date === l.expiryDate,
        )?.qty;
        const math =
          !r.demand.stopped &&
          lost > 0 &&
          sells > 0 &&
          byExpiry !== undefined &&
          byExpiry - older === sells
            ? `${num(byExpiry)} expected sales by ${day(l.expiryDate!)}${i > 0 ? ` − ${num(older)} from ${i === 1 ? "the older lot" : "older lots"}` : ""} = ${num(sells)}`
            : null;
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
            <p className="mt-1.5 text-sm">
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
            {math && <p className="text-sm text-neutral-600">{math}</p>}
          </div>
        );
      })}
      <p className="flex flex-wrap gap-x-4 text-sm text-neutral-700">
        {lots.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-navy-100" />{" "}
            sells before it expires
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-red-300" />{" "}
          {expired.length === 0
            ? "expires unsold"
            : lots.length === 0
              ? "expired"
              : "expired or expires unsold"}
        </span>
      </p>
    </div>
  );
}
