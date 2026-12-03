"use client";
// The full "Late orders" table: every late PO, so Dana can chase them all in one call.
import { day, num } from "@/views/shared/format";
import { notAtRisk } from "@/views/shared/wording";
import type { LatePoRow } from "@/views/rows/types";
import type { Info } from "./column-tips";
import { SplitTable } from "./split-table";
import { CodeCell, ItemLink, TableIntro } from "./table-parts";

// Every late PO, so Dana can chase them all in one call. The ones an item depends on come
// first with the day it runs out; the rest say "Not at risk" (D107).
export function LateTable({ rows, INFO }: { INFO: Info; rows: LatePoRow[] }) {
  return (
    <>
      <TableIntro />
      <SplitTable
        rows={rows}
        empty="No late orders."
        toGroups={(list) => [
          {
            title: null,
            rows: list.map((r) => ({
              key: r.key,
              cells: [
                <CodeCell key="c" code={r.code} />,
                <ItemLink
                  from="late"
                  key="i"
                  code={r.code}
                  name={r.name}
                  handled={r.handled}
                  showCode={false}
                />,
                // One line when there is room; on a narrower laptop it breaks after the PO
                // instead of running into the date column (D195).
                <span key="p">
                  <span className="whitespace-nowrap">{r.po} ·</span>{" "}
                  <span className="whitespace-nowrap">
                    {num(r.qty)} {r.unit}
                  </span>
                </span>,
                day(r.poDue),
                day(r.estimate),
                // This table mixes at-risk and safe orders, so the at-risk one gets the
                // Home's red (D80, D114).
                r.itemRunsOut ? (
                  <b key="r" className="font-semibold text-red-800">
                    Runs out {day(r.itemRunsOut)}
                  </b>
                ) : (
                  <span key="r" className="text-neutral-700">
                    {notAtRisk(r)}
                  </span>
                ),
                r.vendor,
              ],
            })),
          },
        ]}
        head={[
          // Dates need little room; the PO line stays on one line (D114).
          { label: "Item code", width: "w-[10%]", underNameOnPhone: true },
          { label: "Item", width: "w-[16%]" },
          { label: "Late order", width: "w-[14%]" },
          // The vendor's date first, then the app's, each saying whose it is (D121).
          {
            label: "BlueTide date",
            info: INFO.wasDue,
            width: "w-[14%]",
          },
          {
            label: "App estimate",
            info: INFO.ourEstimate,
            width: "w-[14%]",
          },
          // Room for "Not at risk · 17 weeks of stock without it" and a one-line header (D198).
          { label: "If it does not arrive", width: "w-[18%]" },
          { label: "Vendor" },
        ]}
      />
    </>
  );
}
