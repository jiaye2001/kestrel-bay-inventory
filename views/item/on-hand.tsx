// The item page's "On hand" section: every lot, where it is and when it expires.
import {
  type ItemResult,
  addMonths,
  locationName,
  parsePackSize,
} from "@/model/calc";
import { HARBOR, SIX_MONTH_LINE_MONTHS, TODAY } from "@/model/config";
import { dayYear, monthYear, num } from "@/views/shared/format";
import { lotKey } from "@/views/rows/wording";
import { Card, MiniTable, Tag } from "./parts";
import { SIX_MONTHS, sum } from "./wording";

function lotTag(expiry: string | null, soon: Map<string, string>, key: string) {
  if (!expiry) return null;
  if (expiry < TODAY) return <Tag tone="gray">Expired</Tag>;
  if (expiry < addMonths(TODAY, SIX_MONTH_LINE_MONTHS))
    return <Tag tone="dark">Under {SIX_MONTHS}</Tag>;
  const crosses = soon.get(key);
  if (crosses)
    return (
      <Tag tone="light">
        {/* What the line means, with the year so it isn't read as the expiry date (D183). */}
        Under {SIX_MONTHS} left from {dayYear(crosses)}
      </Tag>
    );
  return null;
}

export function WhatWeHave({ r }: { r: ItemResult }) {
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
          expiredQty > 0 ? `+${num(expiredQty)} expired, not sellable` : null,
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
              {/* The tag sits beside the date, so a lot takes two lines, not three (D184). */}
              {lotTag(l.expiryDate, soon, lotKey(l))}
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
