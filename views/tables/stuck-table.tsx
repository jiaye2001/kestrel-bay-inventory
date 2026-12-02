"use client";
// The full "Stock to clear" table: what expires unsold, what is under 6 months, and where it sits.
import { useState } from "react";
import { dayRange, dayYear, num } from "@/views/shared/format";
import { bySoonestLoss } from "@/views/shared/sort";
import { OLD_ITEMS as OLD } from "@/views/shared/wording";
import type { StuckRow } from "@/views/rows/types";
import type { Info } from "./column-tips";
import { SplitTable } from "./split-table";
import type { TableGroup } from "./table";
import {
  CodeCell,
  ItemLink,
  SelectBox,
  TableIntro,
  groupRows,
} from "./table-parts";

// "1,350 under 6 months · sell ~773 at a discount now": the line is already crossed, so the
// discount starts today, whatever the Waste starts date says (D100, D101).
// The second line under Issue: why it will expire, or what to do about it (D122).
function stuckSecondLine(r: StuckRow): string | null {
  if (r.reason) return r.reason;
  const sell = r.underSix + r.soonUnderSix - r.expiresUnsold.qty;
  return sell > 0 ? `Sell about ${num(sell)} at a discount` : null;
}

// Under 6 months left, numbers only so they compare down the column (D122):
// "1,350", "380 / +320 from Nov 30", "60 from Feb 17".
// Plain numbers: two chip colours with no legend read as noise (D125).
const CHIP = "inline-block rounded px-2 py-0.5 text-base tabular-nums ring-1";
const CHIP_HARBOR = `${CHIP} bg-navy-50 text-navy-800 ring-navy-100`;

function underSixCell(r: StuckRow): React.ReactNode {
  if (r.underSix === 0 && r.soonUnderSix === 0) return "—";
  return (
    <span key="u" className="tabular-nums">
      {r.underSix > 0 && <span className="block">{num(r.underSix)}</span>}
      {r.soonUnderSix > 0 && (
        <span
          className={
            r.underSix > 0 ? "block text-sm text-neutral-700" : "block"
          }
        >
          {r.underSix > 0 ? "+" : ""}
          {num(r.soonUnderSix)} soon
        </span>
      )}
    </span>
  );
}

// "1,050 at Harbor" as Home's chip (it costs money every month); own
// warehouses as plain text; how long it has sat at Harbor in small gray (D123).
function whereCell(r: StuckRow): React.ReactNode {
  return (
    <span key="w" className="flex flex-col items-start gap-1">
      {r.where.map((p) => (
        <span key={p.place}>
          <span className={p.harbor ? CHIP_HARBOR : ""}>
            {num(p.qty)} at {p.place}
          </span>
        </span>
      ))}
    </span>
  );
}

export function StuckTable({ rows, INFO }: { INFO: Info; rows: StuckRow[] }) {
  const [group, setGroup] = useState<"none" | "harbor">("none");
  // Same order as the overview by default: soonest loss first (D77). "Most urgent" sounded
  // the same, and "By vendor" adds little on a short list (D98).
  const [sort, setSort] = useState<"soonest" | "cases">("soonest");
  const atRisk = (r: StuckRow) => r.expiresUnsold.qty + r.expired;

  // One list: old items last, under their own heading. "At Harbor or not": Harbor first, it's
  // the part that costs money every month, and old items at Harbor stay in that group, last
  // (D98, D99).
  // One list also puts stock that already expired under its own heading, as on the
  // Home (D80, D101).
  const expiredOnly = (r: StuckRow) => !r.old && r.dateLabel === "expired";
  const rank = (r: StuckRow) =>
    group === "harbor"
      ? (r.atHarbor ? 0 : 2) + (r.old ? 1 : 0)
      : r.old
        ? 2
        : expiredOnly(r)
          ? 1
          : 0;
  const sorted = [...rows].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (sort === "soonest" ? bySoonestLoss(a, b) : atRisk(b) - atRisk(a)),
  );
  const toGroups = (list: StuckRow[]): TableGroup[] =>
    groupRows(list, (r) =>
      group === "harbor"
        ? r.atHarbor
          ? "At Harbor (costs storage)"
          : "Not at Harbor"
        : r.old
          ? OLD
          : expiredOnly(r)
            ? "Already expired"
            : null,
    ).map(([title, rs]) => ({
      title: title && `${title} · ${rs.length}`,
      // Plain columns; the same sentence as the overview (D70).
      rows: rs.map((r) => ({
        key: r.code,
        cells: [
          <CodeCell key="c" code={r.code} />,
          <span key="i">
            <ItemLink
              from="stuck"
              code={r.code}
              name={r.name}
              handled={r.handled}
              showCode={false}
            />
            <span className="mt-0.5 block text-sm text-neutral-700">
              {r.vendor}
            </span>
          </span>,
          // One problem line, one reason-or-action line, and expired stock on its own line;
          // the six-month counts got their own column (D122, replaces D100).
          <span key="a">
            <b className="font-semibold text-navy-900">{r.action}</b>
            {stuckSecondLine(r) && (
              <span className="mt-0.5 block text-sm text-neutral-700">
                {stuckSecondLine(r)}
              </span>
            )}
            {r.expired > 0 && r.expiresUnsold.qty > 0 && (
              <span className="mt-1 block">
                <span className="mr-1.5 inline-block rounded bg-neutral-100 px-1.5 py-0.5 text-sm text-neutral-700 ring-1 ring-neutral-300">
                  Expired
                </span>
                {num(r.expired)} {r.unit}
              </span>
            )}
          </span>,
          underSixCell(r),
          <span key="d">
            {/* The next loss, even when some already expired: that part is under Issue (D165). */}
            <span>
              {r.dateLabel === "expired" ? "Expired " : ""}
              {r.dateLabel === "loss from"
                ? dayRange(r.rangeFrom, r.dateTo) // from the first lot lost, expired or not (D169)
                    .split(" – ")
                    // The dash sits outside the unbreakable dates, so a long range
                    // wraps after it instead of running into the next column (D173).
                    .map((d, i) => (
                      <span key={i}>
                        {i > 0 && " – "}
                        <span className="whitespace-nowrap">{d}</span>
                      </span>
                    ))
                : dayYear(r.dateOn)}
            </span>
          </span>,
          whereCell(r),
        ],
      })),
    }));

  return (
    <>
      <TableIntro>
        <SelectBox
          label="Show"
          value={group}
          onChange={setGroup}
          options={[
            { value: "none", label: "All together" },
            { value: "harbor", label: "Harbor vs. other locations" },
          ]}
        />
        <SelectBox
          label="Sort"
          value={sort}
          onChange={setSort}
          options={[
            { value: "soonest", label: "Expires first" },
            { value: "cases", label: "Most cases" },
          ]}
        />
      </TableIntro>
      <SplitTable
        rows={sorted}
        toGroups={toGroups}
        empty="No stock to clear."
        head={[
          // Issue gets the room Waste starts doesn't need (D119).
          { label: "Item code", width: "w-[10%]", underNameOnPhone: true },
          { label: "Item", width: "w-[15%]" },
          { label: "Issue", info: INFO.whatsWrong, width: "w-[21%]" },
          {
            label: "Under 6 months left",
            info: INFO.underSix,
            width: "w-[16%]",
          },
          {
            label: "Expires unsold",
            info: INFO.expiresOn,
            width: "w-[16%]",
          },
          { label: "Where" },
        ]}
      />
    </>
  );
}
