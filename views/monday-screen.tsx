"use client";
// Dana's Monday screen: one tab per question, with group and sort controls.
import Link from "next/link";
import { useState } from "react";
import InfoTip from "./info-tip";
import DownloadButton from "./download";
import {
  LOCATION_NAMES,
  SELLABLE_LOCATIONS,
  SIX_MONTH_LINE_MONTHS,
  TODAY,
  VENDORS,
} from "@/model/config";
import type {
  AllItemRow,
  HandledRow,
  LateRow,
  OrderNowRow,
  StuckRow,
} from "@/views/rows";
import { DoneSection, TodoSection, type TodoItem } from "./todo-list";

type Tab = "order" | "late" | "stuck" | "all";

const money = (n: number) => "$" + n.toLocaleString("en-US");
const num = (n: number) => n.toLocaleString("en-US");
const day = (iso: string | null) =>
  iso
    ? new Date(iso + "T00:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : "—";

// One-sentence rules shown behind the ⓘ next to column headers. Numbers come from
// lib/config.ts, so changing a rule there also changes what the screen says.
const regions = Object.values(VENDORS);
const list = (xs: string[]) =>
  xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0];
const extraByWeeks = [...new Set(regions.map((v) => v.extraWeeks))]
  .sort((a, b) => b - a)
  .map(
    (w) =>
      `${w} ${w === 1 ? "week" : "weeks"} for ${list(regions.filter((v) => v.extraWeeks === w).map((v) => v.region))}`,
  );
// sixMonthLine comes from the server (page.tsx), so no calculation code runs in the browser.
const makeInfo = (sixMonthLine: string) => ({
  runsOut: `The day we run out at our usual weekly sales. Counts stock in ${list(
    SELLABLE_LOCATIONS.map((l) => LOCATION_NAMES[l]),
  )}. Stock on hold or damaged isn't counted.`,
  arrives: `Today plus how long this vendor really takes: ${regions.map((v) => `${v.region} ${v.leadWeeks} weeks`).join(", ")}.`,
  runsOutOrder: `The day we run out at our usual weekly sales. The red line is sales we'll miss before any new order can land: a new order can't fix that, but another supplier, moving up a PO, or a word with Marco can.`,
  orderAtLeast: `The least to order today so we don't run out once it lands, including extra stock in case it's late (${extraByWeeks.join("; ")}). You may order more, like a full container.`,
  runsOutWithout: "When stock runs out if this late order doesn't show up.",
  wasDue:
    "The vendor's original promised date in BlueTide. It isn't updated when a shipment slips, so the app doesn't use it for planning.",
  value:
    "What we paid for these cases. The red line is what will expire before it sells at our usual pace, oldest cases first: money lost unless we discount.",
  underSix: `Less than ${SIX_MONTH_LINE_MONTHS} months left before it expires (before ${day(sixMonthLine)}, ${sixMonthLine.slice(0, 4)}). Customers won't buy it at full price.`,
  soonUnderSix: `At our usual sales pace, these cases will reach ${SIX_MONTH_LINE_MONTHS} months left before we sell them. Oldest cases sell first.`,
  expired: "Past its expiry date. Can't be sold.",
});
type Info = ReturnType<typeof makeInfo>;

type View = "overview" | Tab;

export default function MondayScreen(props: {
  today: string;
  stockDate: string;
  orderNow: OrderNowRow[];
  lateShipment: LateRow[];
  stuck: StuckRow[];
  handled: HandledRow[];
  allItems: AllItemRow[];
  sixMonthLine: string; // ISO date, worked out on the server
}) {
  const INFO = makeInfo(props.sixMonthLine);
  const [view, setView] = useState<View>("overview"); // D44: one screen first, details on demand
  const [allFilter, setAllFilter] = useState("");
  const [allCategory, setAllCategory] = useState<string | null>(null);
  // Numbers count what's still to do; handled rows sit in the lower block (D34).
  const todo = <T extends { handled: string | null }>(rows: T[]) =>
    rows.filter((r) => !r.handled);
  // Overview: most money expiring first, then most money stuck (D53; the full list keeps its sort options).
  const stuckTodo = [...todo(props.stuck)].sort(
    (a, b) =>
      b.expiresUnsold.value - a.expiresUnsold.value || b.value - a.value,
  );
  const expiringValue = stuckTodo.reduce(
    (sum, r) => sum + r.expiresUnsold.value,
    0,
  );
  const orderTodo = [...todo(props.orderNow)].sort((a, b) =>
    (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999"),
  );
  const lateTodo = todo(props.lateShipment);
  // Late shipments join the run-out list, so whatever runs out first is on top (D54, D55).
  const runOutSoon: (TodoItem & { runsOut: string | null })[] = [
    ...orderTodo.map((r) => ({ ...orderTodoItem(r), runsOut: r.runsOut })),
    ...lateTodo.map((r) => ({ ...lateTodoItem(r), runsOut: r.runsOut })),
  ].sort((a, b) => (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999"));
  const expiring = stuckTodo.filter((r) => r.expiresUnsold.value > 0);
  const stuckRest = stuckTodo.length - expiring.length;
  const restAllExpired = stuckTodo
    .filter((r) => r.expiresUnsold.value === 0)
    .every((r) => r.expired > 0);
  // Everything Dana told the app, even when it already fixed the item (a phone order can turn it OK).
  const done = props.handled.map((r) => ({
    code: r.code,
    name: r.name,
    said: r.until ? `${r.said}, until ${day(r.until)}` : r.said,
    note: r.note,
  }));

  const titles: Record<Tab, { label: string; dot: string }> = {
    order: { label: "Runs out soon", dot: "bg-red-600" },
    late: { label: "Late order", dot: "bg-yellow-400" },
    stuck: { label: "Stuck with", dot: "bg-orange-400" },
    all: { label: "All items", dot: "bg-navy-100 ring-1 ring-navy-600" },
  };

  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <h1 className="text-xl font-semibold">
            Kestrel Bay · Monday ordering
          </h1>
          <p className="text-sm text-navy-100">
            {new Date(props.today + "T00:00:00").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}{" "}
            · Stock as of {day(props.stockDate)} night · Frozen only
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-3 pt-6">
        {view === "overview" ? (
          <div key="overview" className="tab-fade">
            {/* A to-do list: the date or money first, then one thing to do (D55).
                Laptop: the two questions side by side, so both fit on one screen. Phone: one column (D56). */}
            <div className="grid items-start gap-3 lg:grid-cols-2">
              <TodoSection
                title="Runs out soon"
                columns={["Runs out", "Do this today"]}
                dot="bg-red-600"
                right={`${runOutSoon.length} to do · soonest first`}
                empty="Nothing will run out before a new order could get here."
                items={runOutSoon}
                footer={
                  <div className="flex flex-wrap gap-2">
                    <SeeAll
                      onClick={() => setView("order")}
                      label={`Order table (${props.orderNow.length}) →`}
                    />
                    {props.lateShipment.length > 0 && (
                      <SeeAll
                        onClick={() => setView("late")}
                        label={`Late order table (${props.lateShipment.length}) →`}
                      />
                    )}
                  </div>
                }
              />
              <div className="grid gap-3">
                <TodoSection
                  title="Stuck with"
                  columns={["Expires", "Discount or dump"]}
                  dot="bg-orange-400"
                  right={
                    expiringValue > 0
                      ? `~${money(expiringValue)} will expire`
                      : `${stuckTodo.length} items`
                  }
                  empty="Nothing stuck right now."
                  items={expiring.map(stuckTodoItem)}
                  footer={
                    <button
                      onClick={() => setView("stuck")}
                      className="text-base text-navy-600 hover:underline"
                    >
                      {stuckRest > 0
                        ? `+${stuckRest} ${restAllExpired ? "with expired stock to dump" : "more"} · `
                        : ""}
                      See all {props.stuck.length} →
                    </button>
                  }
                />
                <DoneSection items={done} />
              </div>
            </div>

            {/* Every item, browsed in place: category buttons and a find box; results open
                right here, no page jump (D45). "See all" opens the full table. */}
            <section className="mt-3 rounded-lg bg-white px-4 py-3 ring-1 ring-neutral-200">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full bg-navy-100 ring-1 ring-navy-600" />
                  All items ({props.allItems.length})
                </h2>
                <button
                  onClick={() => setView("all")}
                  className="text-base text-navy-600 hover:underline"
                >
                  See all {props.allItems.length} in a table →
                </button>
              </div>
              <ItemFinder
                rows={props.allItems}
                filter={allFilter}
                setFilter={setAllFilter}
                category={allCategory}
                setCategory={setAllCategory}
                compact
              />
            </section>
          </div>
        ) : (
          <section
            key={view}
            className="tab-fade rounded-lg bg-white p-4 ring-1 ring-neutral-200"
          >
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setView("overview")}
                className="rounded-md px-3 py-1.5 text-base text-navy-800 ring-1 ring-navy-600 transition-colors duration-300 hover:bg-navy-50"
              >
                ← Back to overview
              </button>
              <h2 className="flex items-center gap-2 text-xl font-semibold">
                <span className={`h-3 w-3 rounded-full ${titles[view].dot}`} />
                {titles[view].label}
              </h2>
            </div>
            {view === "order" && (
              <OrderNowTab rows={props.orderNow} INFO={INFO} />
            )}
            {view === "late" && (
              <LateTab rows={props.lateShipment} INFO={INFO} />
            )}
            {view === "stuck" && <StuckTab rows={props.stuck} INFO={INFO} />}
            {view === "all" && (
              <AllItemsTab
                rows={props.allItems}
                filter={allFilter}
                setFilter={setAllFilter}
                category={allCategory}
                setCategory={setAllCategory}
              />
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function SeeAll({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    // A quiet link, not a button: it isn't the main thing to do on this screen (D57).
    <button
      onClick={onClick}
      className="text-base text-navy-600 hover:underline"
    >
      {label}
    </button>
  );
}

// One row on the to-do list for each kind of item (D55). Small gaps aren't mentioned.
function orderTodoItem(r: OrderNowRow): TodoItem {
  const gap = r.missedBefore > 0 && r.showGap;
  return {
    code: r.code,
    name: r.name,
    tile: day(r.runsOut),
    tone: "red", // everything on this list needs action today (D55)
    action:
      r.orderAtLeast > 0
        ? `Order ${num(r.orderAtLeast)} ${r.unit}`
        : gap
          ? `Find ~${num(r.missedBefore)} ${r.unit} elsewhere`
          : "Nothing to order",
    sub:
      r.orderAtLeast > 0 && gap
        ? `find ~${num(r.missedBefore)} elsewhere`
        : undefined,
  };
}

function lateTodoItem(r: LateRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    tile: day(r.runsOut),
    tone: "red", // everything on this list needs action today (D55)
    action: `Call ${r.vendor.replace(/\s*\(.*\)$/, "")} about the late order`,
    late: true,
  };
}

function stuckTodoItem(r: StuckRow): TodoItem {
  const v = r.expiresUnsold.value;
  return {
    code: r.code,
    name: r.name,
    tile: v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : money(v),
    tone: "orange",
    // "Discount or dump" is the column caption, so each row only says why (D57).
    action: r.note?.startsWith("No sales")
      ? r.note
      : `~${num(r.expiresUnsold.qty)} ${r.unit} won't sell in time`,
  };
}

function TabIntro({
  text,
  children,
}: {
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="text-base text-neutral-700">{text}</p>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

// A small labeled dropdown, e.g. "Sort: Most $".
function Choice<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-neutral-600">{props.label}</span>
      <select
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
        className="rounded-md bg-white px-2 py-1 text-navy-800 ring-1 ring-neutral-300 transition-colors hover:ring-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600"
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ItemLink({
  code,
  name,
  handled,
}: {
  code: string;
  name: string;
  handled?: string | null;
}) {
  return (
    <span>
      {/* Name first, code small: the same as the to-do lists (D57). */}
      <Link
        href={`/item/${encodeURIComponent(code)}`}
        className="font-medium text-navy-800 hover:underline"
      >
        {name}
      </Link>
      <span className="ml-2 whitespace-nowrap text-sm text-neutral-500">
        {code}
      </span>
      {/* Green = something Dana told the app (same green as the item page). */}
      {handled && (
        <span className="mt-0.5 block w-fit rounded bg-green-50 px-1.5 py-0.5 text-sm text-green-800 ring-1 ring-green-200">
          {handled}
        </span>
      )}
    </span>
  );
}

// Splits rows into named groups, keeping the incoming order inside each group.
function groupRows<T>(
  rows: T[],
  key: (r: T) => string | null,
): [string | null, T[]][] {
  const groups = new Map<string | null, T[]>();
  for (const r of rows) {
    const k = key(r);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return [...groups.entries()];
}

function OrderNowTab({ rows, INFO }: { INFO: Info; rows: OrderNowRow[] }) {
  const [group, setGroup] = useState<"none" | "vendor">("none");
  const sorted = [...rows].sort((a, b) =>
    (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999"),
  );
  const toGroups = (list: OrderNowRow[]): TableGroup[] =>
    groupRows(list, (r) => (group === "vendor" ? r.vendor : null)).map(
      ([title, rs]) => ({
        title,
        rows: rs.map((r) => ({
          key: r.code,
          border: "border-red-600",
          cells: [
            <ItemLink
              key="i"
              code={r.code}
              name={r.name}
              handled={r.handled}
            />,
            <span key="r">
              <b>{day(r.runsOut)}</b>
            </span>,
            day(r.earliestArrival),
            <span key="s">
              <b>
                {r.orderAtLeast > 0
                  ? `${num(r.orderAtLeast)} ${r.unit}`
                  : "Nothing to order"}
              </b>
              <span className="block text-sm text-neutral-600">
                {r.orderAtLeast > 0
                  ? `incl. ${r.extraWeeks} wk extra`
                  : r.coveredBy
                    ? `${r.coveredBy.ref} (${num(r.coveredBy.qty)} ${r.unit}) lands ${day(r.coveredBy.lands)}`
                    : "a new order can't land in time"}
              </span>
            </span>,
            r.vendor,
          ],
        })),
      }),
    );

  return (
    <>
      <TabIntro text="Will run short before a new order can get here. Runs out first at the top.">
        <Choice
          label="Show"
          value={group}
          onChange={setGroup}
          options={[
            { value: "none", label: "Runs out first" },
            { value: "vendor", label: "By vendor" },
          ]}
        />
        <DownloadButton
          file={`kestrel-bay-act-now-${TODAY}.csv`}
          header={[
            "Item",
            "Name",
            "Vendor",
            "Runs out",
            "Short before a new order can land",
            "Arrives if ordered today",
            "Order at least",
            "Unit",
            "Handled",
          ]}
          rows={sorted.map((r) => [
            r.code,
            r.name,
            r.vendor,
            r.runsOut,
            r.missedBefore,
            r.earliestArrival,
            r.orderAtLeast,
            r.unit,
            r.handled,
          ])}
        />
      </TabIntro>
      <SplitTable
        rows={sorted}
        toGroups={toGroups}
        empty="Nothing needs action right now."
        head={[
          { label: "Item" },
          { label: "Runs out", info: INFO.runsOutOrder },
          { label: "Arrives if ordered today", info: INFO.arrives },
          { label: "Order at least", info: INFO.orderAtLeast },
          { label: "Vendor" },
        ]}
      />
    </>
  );
}

// Status words and colors, the same as the tabs (red, yellow, orange), so the list reads at a glance.
const STATUS_TAG: Record<
  AllItemRow["status"],
  { label: string; style: string }
> = {
  order: {
    label: "Runs out soon",
    style: "bg-red-50 text-red-800 ring-red-200",
  },
  late: {
    label: "Late order",
    style: "bg-yellow-50 text-yellow-900 ring-yellow-300",
  },
  stuck: {
    label: "Stuck with",
    style: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  // OK stays quiet: color only where something needs attention (D57).
  ok: { label: "OK", style: "text-neutral-500 ring-transparent" },
  notSelling: {
    label: "Not selling",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
  old: {
    label: "Old-system item",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
};

type FinderProps = {
  rows: AllItemRow[];
  filter: string;
  setFilter: (v: string) => void;
  category: string | null;
  setCategory: (v: string | null) => void;
};

// category: null = nothing picked yet, ALL = the "All" button, otherwise one category.
const ALL = "__all__";

function matches(rows: AllItemRow[], filter: string, category: string | null) {
  const q = filter.trim().toUpperCase();
  return rows.filter(
    (r) =>
      (!category || category === ALL || r.category === category) &&
      (!q ||
        r.code.includes(q) ||
        r.name.toUpperCase().includes(q) ||
        r.vendor.toUpperCase().includes(q)),
  );
}

// Category buttons plus a find box. Click instead of type: easier than thinking of a word (D45).
function ItemFinder(props: FinderProps & { compact?: boolean }) {
  const counts = new Map<string, number>();
  for (const r of props.rows)
    counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  // Biggest categories first, "Old items" last.
  const cats = [...counts.entries()].sort((a, b) =>
    a[0] === "Old items"
      ? 1
      : b[0] === "Old items"
        ? -1
        : b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const shown = matches(props.rows, props.filter, props.category);
  const active = props.filter.trim() !== "" || props.category !== null;

  return (
    <>
      <div
        className="mt-2 flex flex-wrap gap-2"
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
                className={`rounded-full px-3 py-1 text-base ring-1 transition-colors duration-300 ${
                  on
                    ? "bg-navy-800 text-white ring-navy-800"
                    : "bg-white text-navy-800 ring-neutral-300 hover:bg-navy-50"
                }`}
              >
                {c === ALL ? "All" : c}{" "}
                <span className={on ? "text-navy-100" : "text-neutral-600"}>
                  {n}
                </span>
              </button>
            );
          },
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Find any item</span>
          <input
            value={props.filter}
            onChange={(e) => props.setFilter(e.target.value)}
            placeholder="Or type a code, name or vendor, e.g. 16/20"
            className="w-full rounded-md px-3 py-2 text-base ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </label>
        {active && (
          <button
            onClick={() => {
              props.setFilter("");
              props.setCategory(null);
            }}
            className="rounded-md px-3 py-2 text-base text-neutral-700 ring-1 ring-neutral-300 hover:bg-neutral-50"
          >
            Clear
          </button>
        )}
      </div>
      {props.compact ? (
        active && (
          <div className="tab-fade mt-3">
            {shown.length === 0 ? (
              <p className="text-base text-neutral-600">No item matches.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {shown.map((r) => (
                  <li
                    key={r.code}
                    className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                  >
                    <ItemLink code={r.code} name={r.name} handled={r.handled} />
                    <span className="flex shrink-0 flex-wrap items-center gap-3 text-base">
                      <StatusTag status={r.status} />
                      <span>
                        {num(r.onHand)} {r.unit}
                      </span>
                      <span className="text-neutral-600">
                        {r.weeksOfStock === null
                          ? "not selling"
                          : `${num(r.weeksOfStock)} wk`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      ) : shown.length === 0 ? (
        <p className="mt-3 text-base text-neutral-600">No item matches.</p>
      ) : (
        <div className="mt-3">
          <Table
            head={[
              { label: "Item" },
              { label: "Status" },
              { label: "On hand" },
              { label: "Weeks of stock" },
              { label: "Vendor" },
            ]}
            groups={[
              {
                title: active
                  ? `${shown.length} of ${props.rows.length} items`
                  : null,
                rows: shown.map((r) => ({
                  key: r.code,
                  border: "border-neutral-200",
                  cells: [
                    <ItemLink
                      key="i"
                      code={r.code}
                      name={r.name}
                      handled={r.handled}
                    />,
                    <StatusTag key="s" status={r.status} />,
                    `${num(r.onHand)} ${r.unit}`,
                    r.weeksOfStock === null
                      ? "—"
                      : `${num(r.weeksOfStock)} ${r.weeksOfStock === 1 ? "week" : "weeks"}`,
                    r.vendor,
                  ],
                })),
              },
            ]}
          />
        </div>
      )}
    </>
  );
}

function StatusTag({ status }: { status: AllItemRow["status"] }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-sm ring-1 ${STATUS_TAG[status].style}`}
    >
      {STATUS_TAG[status].label}
    </span>
  );
}

// The full All items table: same finder, every row, and Download for Excel (D43, D45).
function AllItemsTab(props: FinderProps) {
  const shown = matches(props.rows, props.filter, props.category);
  return (
    <>
      <TabIntro text="Every frozen item, whether it needs attention or not. Pick a category or type to narrow the list.">
        <DownloadButton
          file={`kestrel-bay-all-items-${TODAY}.csv`}
          header={[
            "Item",
            "Name",
            "Category",
            "Status",
            "On hand",
            "Unit",
            "Weeks of stock",
            "Vendor",
            "Handled",
          ]}
          rows={shown.map((r) => [
            r.code,
            r.name,
            r.category,
            STATUS_TAG[r.status].label,
            r.onHand,
            r.unit,
            r.weeksOfStock ?? "Not selling",
            r.vendor,
            r.handled,
          ])}
        />
      </TabIntro>
      <ItemFinder {...props} />
    </>
  );
}

function LateTab({ rows, INFO }: { INFO: Info; rows: LateRow[] }) {
  return (
    <>
      <TabIntro text="Only OK if an overdue order arrives. Arrival date unknown.">
        <DownloadButton
          file={`kestrel-bay-late-shipment-${TODAY}.csv`}
          header={[
            "Item",
            "Name",
            "Vendor",
            "Left",
            "Runs out without it",
            "Covered only by",
            "Late order qty",
            "BlueTide date",
            "Unit",
            "Handled",
          ]}
          rows={rows.map((r) => [
            r.code,
            r.name,
            r.vendor,
            r.onHand,
            r.runsOut,
            r.po,
            r.poQty,
            r.poDue,
            r.unit,
            r.handled,
          ])}
        />
      </TabIntro>
      <SplitTable
        rows={rows}
        empty="Nothing depends on a late order."
        toGroups={(list) => [
          {
            title: null,
            rows: list.map((r) => ({
              key: r.code,
              border: "border-yellow-400",
              cells: [
                <ItemLink
                  key="i"
                  code={r.code}
                  name={r.name}
                  handled={r.handled}
                />,
                `${num(r.onHand)} ${r.unit}`,
                <b key="r">{day(r.runsOut)}</b>,
                `${r.po} (${num(r.poQty)} ${r.unit})`,
                day(r.poDue),
                r.vendor,
              ],
            })),
          },
        ]}
        head={[
          { label: "Item" },
          { label: "Left" },
          { label: "Runs out without it", info: INFO.runsOutWithout },
          { label: "Covered only by" },
          { label: "Was due", info: INFO.wasDue },
          { label: "Vendor" },
        ]}
      />
    </>
  );
}

// Explains the left color bar on Stuck with rows.
function Legend() {
  const items = [
    { label: "Under 6 months", bar: "bg-orange-700" },
    { label: "Soon under 6 months", bar: "bg-orange-300" },
    { label: "Expired only", bar: "bg-neutral-400" },
  ];
  return (
    <p className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-600">
      <span>Left bar shows the most urgent problem:</span>
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={`inline-block h-3 w-1 ${i.bar}`} />
          {i.label}
        </span>
      ))}
    </p>
  );
}

// 0 = under 6 months, 1 = soon under 6 months, 2 = expired only. Same order as the left bar.
function urgency(r: StuckRow) {
  if (r.underSix > 0) return 0;
  if (r.soonUnderSix > 0) return 1;
  return 2;
}

// Left color shows the most urgent problem the item has.
function stuckBorder(r: StuckRow) {
  if (r.underSix > 0) return "border-orange-700";
  if (r.soonUnderSix > 0) return "border-orange-300";
  return "border-neutral-400";
}

function Qty({ n, unit, color }: { n: number; unit: string; color: string }) {
  if (n === 0) return <span className="text-neutral-400">—</span>;
  return (
    <span className={`font-medium ${color}`}>
      {num(n)} {unit}
    </span>
  );
}

function StuckTab({ rows, INFO }: { INFO: Info; rows: StuckRow[] }) {
  const [group, setGroup] = useState<"none" | "vendor" | "harbor">("none");
  // Same order as the overview box by default: most money expiring first (D53).
  const [sort, setSort] = useState<"expiring" | "money" | "urgent" | "expiry">(
    "expiring",
  );

  const sorted = [...rows].sort((a, b) =>
    sort === "expiring"
      ? b.expiresUnsold.value - a.expiresUnsold.value || b.value - a.value
      : sort === "money"
        ? b.value - a.value
        : sort === "urgent"
          ? urgency(a) - urgency(b) || b.value - a.value
          : a.firstExpiry.localeCompare(b.firstExpiry),
  );
  const toGroups = (list: StuckRow[]): TableGroup[] =>
    groupRows(list, (r) =>
      group === "vendor"
        ? r.vendor
        : group === "harbor"
          ? r.atHarbor
            ? "Has stock at Harbor (paying storage)"
            : "Not at Harbor"
          : null,
    ).map(([title, rs]) => ({
      title,
      rows: rs.map((r) => ({
        key: r.code,
        border: stuckBorder(r),
        cells: [
          <span key="i">
            <ItemLink code={r.code} name={r.name} handled={r.handled} />
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-neutral-600">
              {r.vendor}
              {/* Gray tag, not a status color: it's the reason, not a new status. */}
              {r.note && (
                <span className="rounded bg-neutral-100 px-1.5 py-0.5 font-medium text-neutral-700 ring-1 ring-neutral-300">
                  {r.note}
                </span>
              )}
            </span>
          </span>,
          <span key="v">
            <b>{money(r.value)}</b>
            {r.expiresUnsold.value > 0 && (
              <span className="block text-sm text-red-700">
                ~{money(r.expiresUnsold.value)} expires unsold
              </span>
            )}
          </span>,
          <Qty key="u" n={r.underSix} unit={r.unit} color="text-orange-700" />,
          <Qty
            key="s"
            n={r.soonUnderSix}
            unit={r.unit}
            color="text-orange-500"
          />,
          <Qty key="e" n={r.expired} unit={r.unit} color="text-neutral-600" />,
          r.where,
        ],
      })),
    }));

  return (
    <>
      <TabIntro text="Stock you're unlikely to sell at full price. One row per item.">
        <Choice
          label="Show"
          value={group}
          onChange={setGroup}
          options={[
            { value: "none", label: "One list" },
            { value: "vendor", label: "By vendor" },
            { value: "harbor", label: "At Harbor or not" },
          ]}
        />
        <Choice
          label="Sort"
          value={sort}
          onChange={setSort}
          options={[
            { value: "expiring", label: "Most $ expiring" },
            { value: "money", label: "Most $ stuck" },
            { value: "urgent", label: "Most urgent" },
            { value: "expiry", label: "Expires first" },
          ]}
        />
        <DownloadButton
          file={`kestrel-bay-stuck-with-${TODAY}.csv`}
          header={[
            "Item",
            "Name",
            "Vendor",
            "Value ($)",
            "Expires unsold ($)",
            "Under 6 months",
            "Soon under 6 months",
            "Expired",
            "Unit",
            "Where",
            "Note",
            "Handled",
          ]}
          rows={sorted.map((r) => [
            r.code,
            r.name,
            r.vendor,
            r.value,
            r.expiresUnsold.value,
            r.underSix,
            r.soonUnderSix,
            r.expired,
            r.unit,
            r.where,
            r.note,
            r.handled,
          ])}
        />
      </TabIntro>
      <Legend />
      <SplitTable
        rows={sorted}
        toGroups={toGroups}
        empty="Nothing stuck right now."
        head={[
          { label: "Item" },
          { label: "Value", info: INFO.value },
          {
            label: "Under 6 months",
            info: INFO.underSix,
            color: "text-orange-700",
          },
          {
            label: "Soon under 6 months",
            info: INFO.soonUnderSix,
            color: "text-orange-500",
          },
          { label: "Expired", info: INFO.expired },
          { label: "Where" },
        ]}
      />
    </>
  );
}

// To-do rows on top; rows Dana already handled in a collapsed, grayed block below (D34).
function SplitTable<T extends { handled: string | null }>(props: {
  head: Head[];
  rows: T[];
  toGroups: (rows: T[]) => TableGroup[];
  empty: string;
}) {
  const todo = props.rows.filter((r) => !r.handled);
  const done = props.rows.filter((r) => r.handled);
  return (
    <>
      {todo.length > 0 ? (
        <Table head={props.head} groups={props.toGroups(todo)} />
      ) : (
        <p className="text-sm text-neutral-600">
          {done.length ? "Everything here is handled." : props.empty}
        </p>
      )}
      {done.length > 0 && (
        <details className="mt-4 rounded-md bg-neutral-50 px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium text-green-800">
            Already handled ({done.length})
          </summary>
          <div className="mt-2 opacity-75">
            <Table head={props.head} groups={props.toGroups(done)} />
          </div>
        </details>
      )}
    </>
  );
}

type Head = { label: string; info?: string; color?: string };
type TableRow = { key: string; border: string; cells: React.ReactNode[] };
type TableGroup = { title: string | null; rows: TableRow[] };

// One table on laptop (group titles as divider rows, so columns line up),
// stacked cards on phone (column headers become labels).
function Table({ head, groups }: { head: Head[]; groups: TableGroup[] }) {
  return (
    <>
      <table className="hidden w-full table-fixed text-base sm:table">
        <colgroup>
          <col className="w-[30%]" />
          {head.slice(1).map((h) => (
            <col key={h.label} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-neutral-200 text-left text-sm text-neutral-600">
            {head.map((h, i) => (
              <th
                key={h.label}
                className={`whitespace-nowrap px-2 py-2 font-medium first:pl-3 ${h.color ?? ""}`}
              >
                <span className="inline-flex items-center gap-1">
                  {h.label}
                  {h.info && (
                    <InfoTip text={h.info} alignRight={i >= head.length - 2} />
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.title ?? "all"}>
            {g.title && (
              <tr>
                <th
                  colSpan={head.length}
                  className="px-3 pb-1 pt-4 text-left text-sm font-semibold text-navy-800"
                >
                  {g.title}
                </th>
              </tr>
            )}
            {g.rows.map((r) => (
              <tr
                key={r.key}
                className="border-b border-neutral-100 transition-colors duration-300 hover:bg-navy-50"
              >
                {r.cells.map((c, i) => (
                  <td
                    key={i}
                    className={`px-2 py-2 align-top ${i === 0 ? `border-l-4 pl-3 ${r.border}` : ""}`}
                  >
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      <div className="sm:hidden">
        {groups.map((g) => (
          <div key={g.title ?? "all"}>
            {g.title && (
              <h3 className="mb-1 mt-4 text-sm font-semibold text-navy-800 first:mt-0">
                {g.title}
              </h3>
            )}
            <div className="space-y-2">
              {g.rows.map((r) => (
                <div
                  key={r.key}
                  className={`border-l-4 ${r.border} bg-neutral-50 px-3 py-2 text-sm`}
                >
                  <div className="mb-1">{r.cells[0]}</div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {r.cells.slice(1).map((c, i) => (
                      <div key={i}>
                        <dt
                          className={`text-sm text-neutral-600 ${head[i + 1].color ?? ""}`}
                        >
                          <span className="inline-flex items-center gap-1">
                            {head[i + 1].label}
                            {head[i + 1].info && (
                              <InfoTip
                                text={head[i + 1].info!}
                                alignRight={i % 2 === 1}
                              />
                            )}
                          </span>
                        </dt>
                        <dd>{c}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
