"use client";
// The full "All items" table: a find box, category buttons and every frozen item.
import { useState } from "react";
import { day, num } from "@/views/shared/format";
import { StatusTag } from "@/views/shared/status";
import { OLD_ITEMS as OLD } from "@/views/shared/wording";
import type { AllItemRow } from "@/views/rows/types";
import { ON_HAND_TIP, ON_ORDER_TIP } from "./column-tips";
import { ALL, filterItems } from "./filter-items";
import { type TableRow, Table } from "./table";
import { CodeCell, ItemLink, SelectBox } from "./table-parts";

export type FinderProps = {
  rows: AllItemRow[];
  filter: string;
  setFilter: (v: string) => void;
  category: string | null;
  setCategory: (v: string | null) => void;
};

// Sort by Status (D86, D95): runs out (or late) soonest, then stuck, then what Dana already
// handled, then the rest; by name inside (D86, D88).
const ACTION_RANK: Record<AllItemRow["status"], number> = {
  order: 0,
  late: 0,
  stuck: 1,
  notSelling: 2,
  ok: 3,
  old: 4,
};
const HANDLED_RANK = 1.5; // after the to-dos, before Not selling and OK, as under Done on Home
const rank = (r: AllItemRow) =>
  r.handled && ACTION_RANK[r.status] <= 1
    ? HANDLED_RANK
    : ACTION_RANK[r.status];
function byAction(a: AllItemRow, b: AllItemRow) {
  return (
    rank(a) - rank(b) ||
    (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999") ||
    a.name.localeCompare(b.name)
  );
}

function itemRow(r: AllItemRow): TableRow {
  return {
    key: r.code,
    cells: [
      // The item code first, like BlueTide and Excel: it's the one unique key (D124, D125).
      <CodeCell key="c" code={r.code} />,
      <ItemLink
        from="all"
        key="i"
        code={r.code}
        name={r.name}
        handled={r.handled}
        showCode={false}
      />,
      <StatusTag key="s" status={r.status} />,
      <span key="o">
        {num(r.onHand)} {r.unit}
        {r.expired > 0 && (
          <span className="block text-sm text-neutral-600">
            +{num(r.expired)} expired
          </span>
        )}
      </span>,
      // A number first, like On hand; the date (gray) or "late" (yellow) on a small line (D128).
      r.onOrder === null ? (
        "—"
      ) : (
        <span key="p">
          {r.onOrder.qty > 0 ? (
            <>
              {num(r.onOrder.qty)}
              {r.onOrder.next && (
                <span className="block text-sm text-neutral-600">
                  {day(r.onOrder.next)}
                </span>
              )}
              {r.onOrder.late > 0 && (
                <span className="block text-sm text-yellow-800">
                  +{num(r.onOrder.late)} late
                </span>
              )}
            </>
          ) : (
            <>
              {num(r.onOrder.late)}
              <span className="block text-sm text-yellow-800">late</span>
            </>
          )}
        </span>
      ),
      // Old items sit under their own heading, and Status already says "Not selling" or
      // "OK": don't repeat them here. Only problems get words (D89, D97).
      (r.category === OLD && r.status !== "stuck") ||
      r.status === "notSelling" ||
      r.status === "ok" ? (
        "—"
      ) : r.status === "stuck" ? (
        r.outlook
      ) : (
        <span key="l" className="font-semibold">
          {r.outlook}
        </span>
      ),
      // The full vendor name, as in the other tables, so the find box's "vendor" is
      // something Dana can see (D189).
      r.vendor,
    ],
  };
}

// The full All items table: category buttons plus a find box, then every row. Click instead
// of type: easier than thinking of a word (D45). No intro line: the title, the search box and
// the buttons say it (D86).
export function AllItemsTable(props: FinderProps) {
  const [sort, setSort] = useState<"name" | "action" | "vendor">("action");
  const counts = new Map<string, number>();
  for (const r of props.rows)
    counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  // Biggest categories first, "Old items" last.
  const cats = [...counts.entries()].sort((a, b) =>
    a[0] === OLD
      ? 1
      : b[0] === OLD
        ? -1
        : b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const filtered = filterItems(props.rows, props.filter, props.category);
  // Vendor: one vendor's items together, most urgent first inside it, for a call (D189).
  const shown =
    sort === "action"
      ? [...filtered].sort(byAction)
      : sort === "vendor"
        ? [...filtered].sort(
            (a, b) => a.vendor.localeCompare(b.vendor) || byAction(a, b),
          )
        : filtered;
  // Old items stay in the list, under their own small heading at the bottom (D87).
  const current = shown.filter((r) => r.category !== OLD);
  const old = shown.filter((r) => r.category === OLD);
  const narrowed =
    props.filter.trim() !== "" ||
    (props.category !== null && props.category !== ALL);

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {/* Phone: the box gets its own line, Sort goes under it. Laptop: a box sized for a
            name, with Sort right next to it, not pushed to the far edge (D96). */}
        <label className="relative w-full sm:w-[32rem]">
          <span className="sr-only">Find any item</span>
          <input
            value={props.filter}
            onChange={(e) => props.setFilter(e.target.value)}
            placeholder="Find any item: code, name or vendor, e.g. 16/20, Bien Xanh"
            className="w-full rounded-md py-2 pl-3 pr-10 text-base ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
          {/* Clear sits inside the box it clears, as in any search box (D128). */}
          {props.filter !== "" && (
            <button
              type="button"
              onClick={() => props.setFilter("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-xl leading-none text-neutral-600 hover:bg-neutral-100 hover:text-navy-900"
            >
              ×
            </button>
          )}
        </label>
        <SelectBox
          label="Sort"
          value={sort}
          onChange={setSort}
          options={[
            { value: "action", label: "Status" },
            { value: "name", label: "A–Z" },
            { value: "vendor", label: "Vendor" },
          ]}
        />
      </div>
      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Categories"
      >
        {[[ALL, props.rows.length] as [string, number], ...cats].map(
          ([c, n]) => {
            const on = props.category === c;
            return (
              <button
                key={c}
                onClick={() => props.setCategory(on ? null : c)}
                aria-pressed={on}
                className={`rounded-full px-3 py-1.5 text-sm ring-1 sm:py-1 transition-colors duration-300 ${
                  on
                    ? "bg-navy-800 text-white ring-navy-800"
                    : "bg-white text-navy-800 ring-neutral-300 hover:bg-navy-50"
                }`}
              >
                {c === ALL ? "All" : c}{" "}
                <span className={on ? "text-navy-100" : "text-neutral-700"}>
                  {n}
                </span>
              </button>
            );
          },
        )}
      </div>
      {shown.length === 0 ? (
        <p className="mt-3 text-base text-neutral-700">No item matches.</p>
      ) : (
        <div className="mt-5">
          <Table
            head={[
              { label: "Item code", width: "w-[10%]", underNameOnPhone: true },
              { label: "Item", width: "w-[21%]" },
              // Forecast gets the room so its sentence fits one line and rows stay even (D119, D128).
              { label: "Status", width: "w-[11%]" },
              { label: "On hand", info: ON_HAND_TIP, width: "w-[10%]" },
              { label: "On order", info: ON_ORDER_TIP, width: "w-[10%]" },
              { label: "Forecast", wideOnPhone: true, width: "w-[24%]" },
              { label: "Vendor", underNameOnPhone: true },
            ]}
            groups={[
              {
                title: narrowed
                  ? `${shown.length} ${shown.length === 1 ? "item" : "items"}`
                  : null,
                rows: current.map(itemRow),
              },
              { title: `${OLD} · ${old.length}`, rows: old.map(itemRow) },
            ].filter((g) => g.rows.length > 0)}
          />
        </div>
      )}
    </>
  );
}
