"use client";
// The full "Runs out soon" table: items to order or bridge, and items only a late order covers.
import { useState } from "react";
import { addDays, day, daysApart, num } from "@/views/shared/format";
import { LateOrderTag } from "@/views/shared/status";
import { byRunsOut } from "@/views/shared/sort";
import type { LateRow, RunsOutRow } from "@/views/rows/types";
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

// The second line under "Do this", so each row says why it's here (D103):
// "plus buy ~80 elsewhere for Nov 30 – Dec 6", "Lands Nov 30, in time", or for a bridge
// "to last until Jan 25, when the 600 on order land".
function doThisLine(r: RunsOutRow): string | null {
  const gap = `${day(r.runsOut)} – ${day(addDays(r.gapEnds, -1))}`;
  if (r.orderAtLeast > 0)
    return r.showGap
      ? // The action above has Home's words; this line adds the gap's dates (D197).
        `Gap: ${gap}`
      : // "in time" only when it truly is: LOB-MEAT lands the day after it runs out, a gap
        // too small to list (under a day of sales), so it just says when it lands.
        // Say a small gap honestly, even when it's too small to buy for (D106).
        r.runsOut && r.earliestArrival <= r.runsOut
        ? `Arrives ${day(r.earliestArrival)}, in time`
        : `Arrives ${day(r.earliestArrival)}, ${daysApart(r.runsOut, r.earliestArrival)} after it runs out`;
  if (r.coveredBy)
    return `until the ${num(r.coveredBy.qty)} on order arrive ${day(r.coveredBy.lands)}. No new order needed through ${day(r.planUntil)}.`;
  return null;
}

// One row of the Runs out soon table: an item to order or bridge, or one that only a late
// order covers. Late ones sit in the same list, as on Home, because they're
// often the most urgent (Dana: "if an item is only covered by a late PO, I want to see
// that") (D106).
type OrderTableRow = {
  code: string;
  name: string;
  handled: string | null;
  vendor: string;
  runsOut: string | null;
  late: boolean;
  arrives: string;
  action: string;
  line: string | null;
};

export function RunsOutTable({
  rows,
  late,
  INFO,
}: {
  INFO: Info;
  rows: RunsOutRow[];
  late: LateRow[];
}) {
  const [group, setGroup] = useState<"none" | "vendor">("none");
  const all: OrderTableRow[] = [
    ...rows.map((r) => ({
      code: r.code,
      name: r.name,
      handled: r.handled,
      vendor: r.vendor,
      runsOut: r.runsOut,
      late: false,
      // No new order suggested: a date here only clashed with the PO on the way (D103).
      arrives: r.orderAtLeast > 0 ? day(r.earliestArrival) : "Not in time",
      // Word for word the Home row and the item page's Today card (D190, D197).
      action: r.actionSub ? `${r.action} · ${r.actionSub}` : r.action,
      line: doThisLine(r),
    })),
    ...late.map((r) => ({
      code: r.code,
      name: r.name,
      handled: r.handled,
      vendor: r.vendor,
      runsOut: r.runsOut,
      late: true,
      // What a new order would do if the late one never comes (D109).
      arrives: day(r.earliestArrival),
      action: r.action,
      line: `${r.po} · ${num(r.poQty)} ${r.unit}${r.missedBefore > 0 ? `. If it does not arrive, ${r.orderAtLeast > 0 ? `order at least ${num(r.orderAtLeast)} ${r.unit} and ` : ""}buy about ${num(r.missedBefore)} from another supplier` : ""}`,
    })),
  ].sort(byRunsOut);
  const toGroups = (list: OrderTableRow[]): TableGroup[] =>
    groupRows(list, (r) => (group === "vendor" ? r.vendor : null)).map(
      ([title, rs]) => ({
        title,
        rows: rs.map((r) => ({
          key: r.code,
          cells: [
            // Item code first in every table, like All items (D130).
            <CodeCell key="c" code={r.code} />,
            <span key="i">
              <ItemLink
                from="order"
                code={r.code}
                name={r.name}
                handled={r.handled}
                showCode={false}
              />
              {r.late && <LateOrderTag />}
            </span>,
            <span key="r">
              <b>{day(r.runsOut)}</b>
            </span>,
            r.arrives,
            <span key="s">
              <b>{r.action}</b>
              {r.line && (
                <span className="block text-sm text-neutral-700">{r.line}</span>
              )}
            </span>,
            r.vendor,
          ],
        })),
      }),
    );

  return (
    <>
      <TableIntro>
        <SelectBox
          label="Show"
          value={group}
          onChange={setGroup}
          options={[
            { value: "none", label: "Runs out first" },
            { value: "vendor", label: "By vendor" },
          ]}
        />
      </TableIntro>
      <SplitTable
        rows={all}
        toGroups={toGroups}
        empty="No action needed."
        head={[
          // A date needs little room; the sentence under Do this needs the most (D105).
          // Wider Arrives column for the bigger text (D119), so its header doesn't touch Do this.
          { label: "Item code", width: "w-[10%]", underNameOnPhone: true },
          { label: "Item", width: "w-[18%]" },
          { label: "Runs out", info: INFO.runsOut, width: "w-[10.5%]" },
          {
            // "ETA", like App ETA in Late orders: both are order date + real lead time (D140).
            label: "ETA if ordered today",
            info: INFO.arrives,
            width: "w-[18%]",
          },
          {
            label: "Action",
            info: INFO.orderAtLeast,
            width: "w-[26.5%]",
            wideOnPhone: true,
          },
          { label: "Vendor" },
        ]}
      />
    </>
  );
}
