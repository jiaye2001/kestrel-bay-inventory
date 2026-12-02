"use client";
// Dana's Monday screen: the two to-do lists with their counts (Runs out soon, Stock to clear),
// a side column on the left (run-out calendar, find an item), and full tables one click away.
import Link from "next/link";
import { useEffect, useState } from "react";
import { plainName } from "./item-name";
import InfoTip from "./info-tip";
import { SIX_MONTH_LINE_MONTHS, TODAY, VENDORS } from "@/model/config";
import { addDays, day, dayRange, dayYear, longDay, num } from "./format";
import type {
  AllItemRow,
  HandledRow,
  LatePoRow,
  LateRow,
  RunsOutRow,
  StuckRow,
} from "@/views/rows";
import { WAS_DUE_TIP } from "./tips";
import { SlideOpen } from "./slide-open";
import { TodoSection, RunOutCalendar, type TodoItem } from "./todo-list";

// The full tables, one click away from the overview.
type TableView = "order" | "late" | "stuck" | "all";

// How many stuck items the overview card lists; the rest are one click away (D63).
const STUCK_ON_CARD = 10; // all of them today (7); a long list says "Showing 10 of N" (D93)

// The ⓘ next to a column header holds only a rule the screen can't show, in one
// sentence; everything else is said on the screen itself (D102). Numbers come from
// model/config.ts, so changing a rule there also changes what the screen says.
const regions = Object.values(VENDORS);
// "2 weeks for Vietnam and Chile, 1 for Canada, Alaska and Maine" (D103).
const list = (xs: string[]) =>
  xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0];
const extraByVendor = [...new Set(regions.map((v) => v.extraWeeks))]
  .sort((a, b) => b - a)
  .map(
    (w, i) =>
      `${w}${i === 0 ? (w === 1 ? " week" : " weeks") : ""} for ${list(regions.filter((v) => v.extraWeeks === w).map((v) => v.region))}`,
  )
  .join(", ");
const ON_ORDER_TIP =
  "Next delivery counted in stock. Late orders are not counted.";
const ON_HAND_TIP = "Sellable stock. Expired stock isn't counted.";

// sixMonthLine comes from the server (page.tsx), so no calculation code runs in the browser.
const makeInfo = (sixMonthLine: string) => ({
  arrives: `Today plus the real lead time (${regions.map((v) => `${v.region} ${v.leadWeeks} weeks`).join(", ")}).`,
  orderAtLeast: `Minimum order: covers the lead time plus extra stock (${extraByVendor}). The item page shows what each further week needs.`,
  wasDue: WAS_DUE_TIP,
  ourEstimate: `Order date plus the real lead time (${regions.map((v) => `${v.region} ${v.leadWeeks} weeks`).join(", ")}). Actual arrival date is unknown.`,
  runsOut:
    "Counts only sellable stock, plus orders on the way. Late orders aren't counted.",
  whatsWrong: `Estimated from the sales forecast, oldest cases sold first. Under ${SIX_MONTH_LINE_MONTHS} months means it expires before ${day(sixMonthLine)}, ${sixMonthLine.slice(0, 4)}.`,
  expiresOn:
    "Expiry dates of the lots that won't sell in time, first to last. The item page lists each lot with its cases.",
  underSix: `Expires before ${day(sixMonthLine)}, ${sixMonthLine.slice(0, 4)}, so it can't be sold at full price. "Soon": more cross that line before they sell. The item page shows each lot's date.`,
});
type Info = ReturnType<typeof makeInfo>;

type View = "overview" | TableView;
const VIEWS: View[] = ["overview", "order", "late", "stuck", "all"];

export default function MondayScreen(props: {
  today: string;
  stockDate: string;
  runsOut: RunsOutRow[];
  lateOrder: LateRow[];
  latePos: LatePoRow[];
  stuck: StuckRow[];
  handled: HandledRow[];
  allItems: AllItemRow[];
  sixMonthLine: string; // ISO date, worked out on the server
}) {
  const INFO = makeInfo(props.sixMonthLine);
  // D44: one screen first, details on demand. Each view has its own address (/?view=stuck),
  // so the browser's Back button returns to the overview (D70).
  const [view, setViewState] = useState<View>("overview");
  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get("view");
      setViewState(v && VIEWS.includes(v as View) ? (v as View) : "overview");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    window.history.pushState(null, "", v === "overview" ? "/" : `/?view=${v}`);
    window.scrollTo(0, 0);
  };
  const [allFilter, setAllFilter] = useState("");
  const [allCategory, setAllCategory] = useState<string | null>(null);
  // Numbers count what's still to do; handled rows show under Done (D34, D55).
  const todo = <T extends { handled: string | null }>(rows: T[]) =>
    rows.filter((r) => !r.handled);
  // Overview: soonest loss first, like Runs out soon; stock that already expired after (D77).
  const stuckTodo = [...todo(props.stuck)].sort(bySoonestLoss);
  const runsOutTodo = [...todo(props.runsOut)].sort((a, b) =>
    (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999"),
  );
  const lateTodoRows = todo(props.lateOrder);
  // Every late PO, at-risk first (rows.ts already sorts them), for the card's second view.
  const lateTodo = todo(props.latePos);
  const [cardView, setCardView] = useState<"runs" | "late">("runs");
  // Late orders join the run-out list, so whatever runs out first is on top (D54, D55).
  const runOutSoon: (TodoItem & { runsOut: string | null })[] = [
    ...runsOutTodo.map((r) => ({ ...runsOutTodoItem(r), runsOut: r.runsOut })),
    ...lateTodoRows.map((r) => ({ ...lateTodoItem(r), runsOut: r.runsOut })),
  ].sort((a, b) => (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999"));
  // Expired stock is stock to clear too, so it keeps its own rows and the count matches the
  // list (D126, undoes D124's one-line summary).
  const stuckShown = stuckTodo.slice(0, STUCK_ON_CARD);
  const stuckRest = stuckTodo.length - stuckShown.length;
  // What Dana already marked handled leaves the card; a line under the card says how many
  // and opens the table, where they sit under Done (D134, replaces the Done panel).
  const handledRunsOut =
    props.runsOut.filter((r) => r.handled).length +
    props.lateOrder.filter((r) => r.handled).length;
  const handledStuck = props.stuck.filter((r) => r.handled).length;
  const handledLate = props.latePos.filter((r) => r.handled).length;
  // Plain text, not a second link to the same table (D135).
  const handledNote = (n: number) => (
    <p className="w-full text-sm text-neutral-600">{n} marked handled</p>
  );

  const titles: Record<TableView, { label: string }> = {
    order: { label: "Runs out soon" },
    late: { label: "Late orders" },
    stuck: { label: "Stock to clear" },
    all: { label: "All items" },
  };

  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 sm:px-6">
          <h1 className="text-xl font-semibold">
            <button
              onClick={() => setView("overview")}
              className="flex items-center gap-3 text-left"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-600 text-sm font-bold tracking-wide"
              >
                KB
              </span>
              <span className="whitespace-nowrap">Kestrel Bay</span>
              <span className="hidden font-normal text-navy-100 sm:inline">
                · Monday ordering
              </span>
            </button>
          </h1>
          <p className="text-sm leading-snug text-navy-100 sm:text-right">
            <span className="block font-medium text-white">
              {longDay(props.today)}
            </span>
            Stock as of {day(props.stockDate)} night · Frozen only
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 pb-3 pt-6">
        {view === "overview" ? (
          <div key="overview" className="fade-in">
            {/* Laptop: the side column sits left, so the calendar is right next to Runs out soon;
                the two cards keep their width, so it stays one screen (D129, D132, after trying
                four columns in D131). Phone and smaller screens keep DOM order: the two lists
                Dana acts on first, then the tools. */}
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[19rem_minmax(0,1fr)_minmax(0,1fr)]">
              <div className="xl:col-start-2 xl:row-start-1">
                {/* A switch on the card: Runs out soon is the default and never loses a risk
                    (the late-PO item stays first, with its tag); Late orders lists every late
                    PO for chasing the vendor (D147). */}
                <TodoSection
                  title="Runs out soon"
                  heading={
                    <CardSwitch
                      value={cardView}
                      onChange={setCardView}
                      options={[
                        {
                          value: "runs",
                          label: "Runs out soon",
                          count: runOutSoon.length,
                        },
                        {
                          value: "late",
                          label: "Late orders",
                          count: lateTodo.length,
                        },
                      ]}
                    />
                  }
                  viewKey={cardView}
                  empty={
                    cardView === "runs"
                      ? "Nothing will run out before a new order could get here."
                      : "No late orders."
                  }
                  items={
                    cardView === "runs" ? runOutSoon : lateTodo.map(latePoItem)
                  }
                  reserve={
                    cardView === "runs" ? lateTodo.map(latePoItem) : runOutSoon
                  }
                  footer={
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {cardView === "runs" ? (
                        <SeeAll
                          onClick={() => setView("order")}
                          label="See all items running out →"
                        />
                      ) : (
                        <SeeAll
                          onClick={() => setView("late")}
                          label="See the late orders table →"
                        />
                      )}
                      {cardView === "runs"
                        ? handledRunsOut > 0 && handledNote(handledRunsOut)
                        : handledLate > 0 && handledNote(handledLate)}
                    </div>
                  }
                />
              </div>
              <div className="xl:col-start-3 xl:row-start-1">
                <TodoSection
                  title="Stock to clear"
                  count={stuckTodo.length}
                  empty="Nothing to clear right now."
                  items={stuckShown
                    .filter((r) => r.dateLabel !== "expired")
                    .map(stuckTodoItem)}
                  // Expired stock is stock to clear too, so it stays on the card and in the
                  // count, folded into one line that opens in place (D126).
                  folded={(() => {
                    const expired = stuckShown.filter(
                      (r) => r.dateLabel === "expired",
                    );
                    return expired.length === 0
                      ? undefined
                      : {
                          label: `${expired.length} already expired · ${num(expired.reduce((s, r) => s + r.expired, 0))} cases to dump`,
                          items: expired.map((r) => ({
                            ...stuckTodoItem(r),
                            compact: true,
                            action: `Dump ${num(r.expired)} ${r.unit}`,
                          })),
                        };
                  })()}
                  footer={
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      <SeeAll
                        onClick={() => setView("stuck")}
                        label={`${stuckRest > 0 ? `Showing ${stuckShown.length} of ${stuckTodo.length} · ` : ""}See all stock to clear →`}
                      />
                      {handledStuck > 0 && handledNote(handledStuck)}
                    </div>
                  }
                />
              </div>
              <aside className="grid content-start gap-4 lg:col-span-2 lg:grid-cols-2 xl:col-span-1 xl:col-start-1 xl:row-start-1 xl:grid-cols-1">
                <RunOutCalendar
                  today={props.today}
                  items={runOutSoon
                    .filter((t) => t.runsOut)
                    .map((t) => ({
                      code: t.code,
                      name: t.name,
                      date: t.runsOut!,
                      late: !!t.late,
                    }))}
                />

                <FindItem
                  rows={props.allItems}
                  filter={allFilter}
                  setFilter={setAllFilter}
                  onSeeAll={() => setView("all")}
                />
              </aside>
            </div>
          </div>
        ) : (
          <section
            key={view}
            className="fade-in rounded-xl border border-neutral-200 bg-white p-5 shadow-sm"
          >
            {/* A breadcrumb: where you are and the way back, on the title line (D87). */}
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
              <h2
                aria-label={`Monday screen, ${titles[view].label}`}
                className="flex flex-wrap items-baseline gap-x-2 text-xl"
              >
                <button
                  onClick={() => setView("overview")}
                  className="py-2 text-navy-600 underline-offset-4 hover:underline sm:py-0"
                >
                  Monday screen
                </button>
                <span aria-hidden="true" className="text-neutral-400">
                  ›
                </span>
                <span aria-current="page" className="font-semibold">
                  {titles[view].label}
                </span>
              </h2>
            </div>
            {view === "order" && (
              <RunsOutTable
                rows={props.runsOut}
                INFO={INFO}
                late={props.lateOrder}
              />
            )}
            {view === "late" && <LateTable rows={props.latePos} INFO={INFO} />}
            {view === "stuck" && <StuckTable rows={props.stuck} INFO={INFO} />}
            {view === "all" && (
              <AllItemsTable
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

// Find an item from the side column: type, and matches show right under the box (D65).
// Categories and the full table are one click away ("See all").
function FindItem(props: {
  rows: AllItemRow[];
  filter: string;
  setFilter: (v: string) => void;
  onSeeAll: () => void;
}) {
  // Just the box: categories live in the full table ("See all"), so this card stays calm (D65, D68).
  const typing = props.filter.trim() !== "";
  const shown = typing
    ? filterItems(props.rows, props.filter, null).slice(0, 6)
    : [];
  return (
    <section className="rounded-xl border border-neutral-200 bg-white px-5 py-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-navy-900">Find an item</h2>
        <button
          onClick={props.onSeeAll}
          className="text-sm text-navy-600 hover:underline"
        >
          See all {props.rows.length} items →
        </button>
      </div>
      <label className="mt-2 block">
        <span className="sr-only">Find an item</span>
        <input
          value={props.filter}
          onChange={(e) => props.setFilter(e.target.value)}
          placeholder="Code, name or vendor, e.g. 16/20"
          className="w-full rounded-md px-3 py-2 text-base ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
        />
      </label>
      {typing && shown.length === 0 && (
        <p className="mt-2 text-sm text-neutral-700">No item matches.</p>
      )}
      {shown.length > 0 && (
        <ul className="fade-in mt-2 divide-y divide-neutral-100">
          {shown.map((r) => (
            <li key={r.code}>
              <Link
                href={`/item/${encodeURIComponent(r.code)}`}
                className="-mx-2 flex items-center justify-between gap-2 rounded-md px-2 py-2 hover:bg-navy-50"
              >
                <span className="min-w-0">
                  <span className="block font-medium leading-snug text-navy-800">
                    {r.name}
                  </span>
                  <span className="text-sm text-neutral-700">{r.code}</span>
                </span>
                <StatusTag status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SeeAll({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    // A quiet link, not a button: it isn't the main thing to do on this screen (D57).
    <button
      onClick={onClick}
      className="text-left text-base text-navy-600 hover:underline"
    >
      {label}
    </button>
  );
}

// One row on the to-do list for each kind of item (D55). The words come from views/rows.ts,
// the same ones the tables and the item page use (D70).
function runsOutTodoItem(r: RunsOutRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    ...dateTile(r.runsOut),
    tone: "red", // everything on this list needs action today (D55)
    action: r.action,
    sub: r.actionSub,
  };
}

function lateTodoItem(r: LateRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    ...dateTile(r.runsOut),
    tone: "red", // everything on this list needs action today (D55)
    action: r.action,
    // "or buy about 538 from another supplier" is in the table and on the item page (D126).
    // The vendor's first question is "which PO?", so it's on the row, not behind a hover (D104).
    detail: `${r.po} · ${num(r.poQty)} ${r.unit}`,
    late: true,
  };
}

// A late PO on the card's Late orders view: BlueTide's date in the tile (red when the item
// runs out without it), the PO, and the risk in plain words (D147).
function latePoItem(r: LatePoRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    // The tile is the date BlueTide gave, not a run-out day, so it stays gray: on this card
    // red only means "runs out", in the line below (D152).
    tileTop: "was due",
    ...dateTile(r.poDue),
    tone: "gray",
    action: `${r.po} · ${num(r.qty)} ${r.unit}`,
    detail: r.itemRunsOut
      ? `Runs out ${day(r.itemRunsOut)} without it`
      : "Not at risk",
    detailTone: r.itemRunsOut ? "red" : undefined,
  };
}

// Two buttons in a card header; the picked one looks raised (D147).
function CardSwitch<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count: number }[];
}) {
  return (
    <div
      role="group"
      aria-label="Show"
      className="inline-flex rounded-lg bg-neutral-100 p-1"
    >
      {props.options.map((o) => {
        const on = o.value === props.value;
        return (
          <button
            key={o.value}
            onClick={() => props.onChange(o.value)}
            aria-pressed={on}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-base transition-colors ${on ? "bg-white font-semibold text-navy-900 shadow-sm" : "text-neutral-700 hover:text-navy-900"}`}
          >
            {o.label}
            <span
              className={`rounded-full px-2 text-sm tabular-nums ${on ? "bg-navy-50 text-navy-800 ring-1 ring-navy-100" : "text-neutral-600"}`}
            >
              {o.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// "Thu / Nov 26 / 2026": the year matters once dates cross into next year (Feb 10, 2027) (D64).
function dateTile(iso: string | null) {
  if (!iso) return { tile: "—" };
  const d = new Date(iso + "T00:00:00Z");
  return {
    // No weekday: the calendar shows it, and both cards' tiles now match (D129).
    tile: day(iso),
    // The year only when it isn't this year, so 2027 stands out (D76).
    tileBottom:
      d.getUTCFullYear() === Number(TODAY.slice(0, 4))
        ? undefined
        : String(d.getUTCFullYear()),
  };
}

// Stock to clear uses a date tile too, like Runs out soon: when the first batch that won't sell
// expires (or expired). The money is in the sentence, next to the cases (D70).
function stuckTodoItem(r: StuckRow): TodoItem {
  const d = dateTile(r.dateOn);
  return {
    code: r.code,
    name: r.name,
    // Just the date (D79): the sentence says "won't sell" or "already expired";
    // gray marks stock that already expired, as a hint, not the only clue.
    tile: d.tile,
    tileBottom: d.tileBottom,
    tone: r.dateLabel === "expired" ? "gray" : "orange",
    harbor: r.harborQty > 0 ? `${num(r.harborQty)} at Harbor` : undefined,
    action: r.short,
  };
}

function TableIntro({
  text,
  children,
}: {
  text?: string; // left out where the title already says it (D98)
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      {text ? <p className="text-base text-neutral-700">{text}</p> : <span />}
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

// A small labeled dropdown, e.g. "Sort: Most $".
function SelectBox<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-neutral-700">{props.label}</span>
      <select
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
        className="select-box min-h-10 rounded-md border border-neutral-400 py-1.5 pl-3 text-base text-navy-900 transition-colors hover:border-navy-600 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600"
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
  showCode = true,
}: {
  code: string;
  name: string;
  handled?: string | null;
  showCode?: boolean; // All items has its own Code column (D124)
}) {
  return (
    <span>
      {/* Name first, code small: the same as the to-do lists (D57). */}
      <Link
        href={`/item/${encodeURIComponent(code)}`}
        className="text-navy-800 hover:underline"
      >
        {name}
      </Link>
      {showCode && (
        <span className="ml-2 whitespace-nowrap text-sm text-neutral-700">
          {code}
        </span>
      )}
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

// The second line under "Do this", so each row says why it's here (D103):
// "plus buy ~80 elsewhere for Nov 30 – Dec 6", "Lands Nov 30, in time", or for a bridge
// "to last until Jan 25, when the 600 on order land".
// "a day" / "3 days" between two ISO dates.
function daysAfter(from: string | null, to: string): string {
  const n = from
    ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
    : 0;
  return n === 1 ? "a day" : `${n} days`;
}

function doThisLine(r: RunsOutRow): string | null {
  const gap = `${day(r.runsOut)} – ${day(addDays(r.gapEnds, -1))}`;
  if (r.orderAtLeast > 0)
    return r.showGap
      ? `plus about ${num(r.missedBefore)} ${r.unit} from another supplier for ${gap}`
      : // "in time" only when it truly is: LOB-MEAT lands the day after it runs out, a gap
        // too small to list (under a day of sales), so it just says when it lands.
        // Say a small gap honestly, even when it's too small to buy for (D106).
        r.runsOut && r.earliestArrival <= r.runsOut
        ? `Arrives ${day(r.earliestArrival)}, in time`
        : `Arrives ${day(r.earliestArrival)}, ${daysAfter(r.runsOut, r.earliestArrival)} after it runs out`;
  if (r.coveredBy)
    return `until the ${num(r.coveredBy.qty)} on order arrive ${day(r.coveredBy.lands)}. No new order needed through ${day(r.planUntil)}.`;
  return null;
}

// One row of the Runs out soon table: an item to order or bridge, or one that only a late
// order covers. Late ones sit in the same list, as on the Monday screen, because they're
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

function RunsOutTable({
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
      action: r.orderAtLeast > 0 ? `${r.action} today` : r.action,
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
  ].sort((a, b) => (a.runsOut ?? "9999").localeCompare(b.runsOut ?? "9999"));
  const toGroups = (list: OrderTableRow[]): TableGroup[] =>
    groupRows(list, (r) => (group === "vendor" ? r.vendor : null)).map(
      ([title, rs]) => ({
        title,
        rows: rs.map((r) => ({
          key: r.code,
          cells: [
            // Item code first in every table, like All items (D130).
            <span key="c" className="whitespace-nowrap pr-4 text-neutral-700">
              {r.code}
            </span>,
            <span key="i">
              <ItemLink
                code={r.code}
                name={r.name}
                handled={r.handled}
                showCode={false}
              />
              {r.late && (
                <span className="ml-2 whitespace-nowrap rounded bg-yellow-50 px-1.5 py-0.5 text-sm text-yellow-900 ring-1 ring-yellow-300">
                  late order
                </span>
              )}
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
        empty="Nothing needs action right now."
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

// Status words and colors, the same as the Monday screen (red, yellow, orange); OK stays quiet.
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
    label: "Stock to clear",
    style: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  // OK stays quiet: color only where something needs attention (D57).
  ok: { label: "OK", style: "text-neutral-600 ring-transparent" },
  notSelling: {
    label: "Not selling",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
  old: {
    label: "Old item",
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
const OLD = "Old items";

function filterItems(
  rows: AllItemRow[],
  filter: string,
  category: string | null,
) {
  const q = filter.trim().toUpperCase();
  return rows.filter(
    (r) =>
      (!category || category === ALL || r.category === category) &&
      (!q ||
        r.code.includes(q) ||
        plainName(r.name).toUpperCase().includes(q) ||
        r.vendor.toUpperCase().includes(q)),
  );
}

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
const HANDLED_RANK = 1.5; // after the to-dos, before Not selling and OK, as under Done on the Monday screen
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
      <span key="c" className="whitespace-nowrap pr-4 text-neutral-700">
        {r.code}
      </span>,
      <ItemLink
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
      r.category === OLD ? "—" : r.region,
    ],
  };
}

// Category buttons plus a find box. Click instead of type: easier than thinking of a word (D45).
function ItemFinder(props: FinderProps) {
  const [sort, setSort] = useState<"name" | "action">("action");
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
  const shown = sort === "action" ? [...filtered].sort(byAction) : filtered;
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
        <label className="relative w-full sm:w-[28rem]">
          <span className="sr-only">Find any item</span>
          <input
            value={props.filter}
            onChange={(e) => props.setFilter(e.target.value)}
            placeholder="Find any item: code, name or vendor, e.g. 16/20"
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
              { label: "Item", width: "w-[22%]" },
              // Forecast gets the room so its sentence fits one line and rows stay even (D119, D128).
              { label: "Status", width: "w-[11%]" },
              { label: "On hand", info: ON_HAND_TIP, width: "w-[10%]" },
              { label: "On order", info: ON_ORDER_TIP, width: "w-[10%]" },
              { label: "Forecast", wideOnPhone: true, width: "w-[27%]" },
              { label: "From", underNameOnPhone: true },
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

function StatusTag({ status }: { status: AllItemRow["status"] }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-sm ring-1 ${STATUS_TAG[status].style}`}
    >
      {STATUS_TAG[status].label}
    </span>
  );
}

// The full All items table: the finder and every row. No intro line: the title, the
// search box and the buttons say it (D86).
function AllItemsTable(props: FinderProps) {
  return <ItemFinder {...props} />;
}

// Every late PO, so Dana can chase them all in one call. The ones an item depends on come
// first with the day it runs out; the rest say "Not at risk" (D107).
function LateTable({ rows, INFO }: { INFO: Info; rows: LatePoRow[] }) {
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
                <span
                  key="c"
                  className="whitespace-nowrap pr-4 text-neutral-700"
                >
                  {r.code}
                </span>,
                <ItemLink
                  key="i"
                  code={r.code}
                  name={r.name}
                  handled={r.handled}
                  showCode={false}
                />,
                <span key="p" className="whitespace-nowrap">
                  {r.po} · {num(r.qty)} {r.unit}
                </span>,
                day(r.poDue),
                day(r.estimate),
                // This table mixes at-risk and safe orders, so the at-risk one gets the
                // Monday screen's red (D80, D114).
                r.itemRunsOut ? (
                  <b key="r" className="font-semibold text-red-800">
                    Runs out {day(r.itemRunsOut)}
                  </b>
                ) : (
                  <span key="r" className="text-neutral-700">
                    Not at risk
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
          { label: "Item", width: "w-[20%]" },
          { label: "Late order", width: "w-[18%]" },
          // The vendor's date first, then the app's, each saying whose it is (D121).
          {
            label: "BlueTide date",
            info: INFO.wasDue,
            width: "w-[12%]",
          },
          { label: "App ETA", info: INFO.ourEstimate, width: "w-[11%]" },
          { label: "If it does not arrive", width: "w-[15%]" },
          { label: "Vendor" },
        ]}
      />
    </>
  );
}

// "1,350 under 6 months · sell ~773 at a discount now": the line is already crossed, so the
// discount starts today, whatever the Waste starts date says (D100, D101).
// The second line under Issue: why it will expire, or what to do about it (D122).
function stuckSecondLine(r: StuckRow): string | null {
  if (r.reason) return r.reason;
  const sell = r.underSix + r.soonUnderSix - r.expiresUnsold.qty;
  return sell > 0 ? `Discount about ${num(sell)} now` : null;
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

// "1,050 at Harbor" as the Monday screen's chip (it costs money every month); own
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

// Stock about to be lost comes first, by the day the loss starts; stock that already
// expired follows (D77).
function bySoonestLoss(a: StuckRow, b: StuckRow) {
  const rank = (r: StuckRow) =>
    r.dateLabel === "loss from"
      ? r.expired > 0
        ? 0 // the loss already started (SAL-POR8: 60 expired), so it comes first (D122)
        : 1
      : r.dateLabel === "expired"
        ? 2
        : 3;
  return rank(a) - rank(b) || a.dateOn.localeCompare(b.dateOn);
}

function StuckTable({ rows, INFO }: { INFO: Info; rows: StuckRow[] }) {
  const [group, setGroup] = useState<"none" | "harbor">("none");
  // Same order as the overview by default: soonest loss first (D77). "Most urgent" sounded
  // the same, and "By vendor" adds little on a short list (D98).
  const [sort, setSort] = useState<"soonest" | "cases">("soonest");
  const atRisk = (r: StuckRow) => r.expiresUnsold.qty + r.expired;

  // One list: old items last, under their own heading. "At Harbor or not": Harbor first, it's
  // the part that costs money every month, and old items at Harbor stay in that group, last
  // (D98, D99).
  // One list also puts stock that already expired under its own heading, as on the
  // Monday screen (D80, D101).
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
          <span key="c" className="whitespace-nowrap pr-4 text-neutral-700">
            {r.code}
          </span>,
          <span key="i">
            <ItemLink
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
                ? dayRange(r.dateOn, r.dateTo)
                    .split(" – ")
                    .map((d, i) => (
                      <span key={i} className="whitespace-nowrap">
                        {i > 0 && " – "}
                        {d}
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
        empty="Nothing to clear right now."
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

// To-do rows on top; rows Dana already handled in a collapsed "Done" block below (D34, D55).
function SplitTable<T extends { handled: string | null }>(props: {
  head: Head[];
  rows: T[];
  toGroups: (rows: T[]) => TableGroup[];
  empty: string;
}) {
  const todo = props.rows.filter((r) => !r.handled);
  const done = props.rows.filter((r) => r.handled);
  const [doneOpen, setDoneOpen] = useState(false);
  return (
    <>
      {todo.length > 0 ? (
        <Table head={props.head} groups={props.toGroups(todo)} />
      ) : (
        <p className="text-sm text-neutral-700">
          {done.length ? "Everything here is handled." : props.empty}
        </p>
      )}
      {done.length > 0 && (
        // Opens with the same slide as the overview's folded rows (D137).
        <div className="mt-4 rounded-md bg-neutral-50 px-3 py-2">
          <button
            onClick={() => setDoneOpen(!doneOpen)}
            aria-expanded={doneOpen}
            className="flex w-full items-center justify-between text-left text-sm font-medium text-green-800"
          >
            <span>Done ({done.length})</span>
            <span className="text-navy-600">
              {doneOpen ? "Hide ▴" : "Show ▾"}
            </span>
          </button>
          <SlideOpen open={doneOpen}>
            <div className="mt-2 opacity-75">
              <Table head={props.head} groups={props.toGroups(done)} />
            </div>
          </SlideOpen>
        </div>
      )}
    </>
  );
}

type Head = {
  label: string;
  info?: string;
  underNameOnPhone?: boolean; // phone card: a small gray line under the name, no label (D86)
  wideOnPhone?: boolean; // phone card: the full card width, for longer sentences (D97)
  width?: string; // laptop column width as a Tailwind class, e.g. "w-[10%]"; others share the rest (D105)
};

// A cell with nothing to say: blank on laptop, left out of phone cards (D86).
const isEmpty = (c: React.ReactNode) =>
  c === null || c === undefined || c === "—";
type TableRow = { key: string; cells: React.ReactNode[] };
type TableGroup = { title: string | null; rows: TableRow[] };

// One table on laptop (group titles as divider rows, so columns line up),
// stacked cards on phone (column headers become labels).
function Table({ head, groups }: { head: Head[]; groups: TableGroup[] }) {
  // Phone card title: the first column that isn't drawn under the name.
  const titleAt = Math.max(
    0,
    head.findIndex((h) => !h.underNameOnPhone),
  );
  return (
    <>
      <table className="hidden w-full table-fixed text-base sm:table">
        <colgroup>
          <col className={head[0].width ?? "w-[30%]"} />
          {head.slice(1).map((h) => (
            <col key={h.label} className={h.width} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-neutral-300 text-left text-base text-neutral-800">
            {head.map((h, i) => (
              <th
                key={h.label}
                scope="col"
                className="px-2 py-2 align-bottom font-semibold first:pl-3"
              >
                {/* A narrow laptop wraps the header onto two lines instead of letting it
                    run into the next column; the ⓘ stays with the last word (D158). */}
                {h.label.split(" ").slice(0, -1).join(" ")}{" "}
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  {h.label.split(" ").slice(-1)[0]}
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
                  scope="colgroup"
                  className="border-t border-neutral-300 bg-neutral-50 px-3 py-2 text-left text-sm font-semibold text-neutral-700"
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
                    className={`px-2 py-2 align-top ${i === 0 ? "pl-3" : ""}`}
                  >
                    {c === "—" ? (
                      <span aria-label="none" className="text-neutral-600">
                        —
                      </span>
                    ) : (
                      c
                    )}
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
              <h3 className="mb-2 mt-4 rounded-md border-t-2 border-navy-800 bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-900 first:mt-0">
                {g.title}
              </h3>
            )}
            <div className="space-y-2">
              {g.rows.map((r) => (
                <div
                  key={r.key}
                  className="rounded-md bg-neutral-50 px-3 py-2 text-sm"
                >
                  <div className="mb-1">
                    {r.cells[titleAt]}
                    {r.cells.map((c, i) =>
                      head[i].underNameOnPhone && !isEmpty(c) ? (
                        <div key={i} className="text-sm text-neutral-700">
                          {c}
                        </div>
                      ) : null,
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {r.cells
                      .map((c, i) => ({ c, h: head[i], i }))
                      .filter(
                        ({ c, h, i }) =>
                          i !== titleAt && !h.underNameOnPhone && !isEmpty(c),
                      )
                      .map(({ c, h }, i) => (
                        <div
                          key={h.label}
                          className={h.wideOnPhone ? "col-span-2" : undefined}
                        >
                          <dt className="text-sm text-neutral-700">
                            <span className="inline-flex items-center gap-1">
                              {h.label}
                              {h.info && (
                                <InfoTip
                                  text={h.info}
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
