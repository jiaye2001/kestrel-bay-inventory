"use client";
// The Monday overview as a to-do list (D55): a date tile on the left (when it runs out, or
// when stock starts to expire unsold), the item, and one thing to do. The why is one click
// away, on the item page.
// Words that would repeat on every row ("runs out", "Discount or dump") sit once in the
// card title instead (D57, D59).
import Link from "next/link";
import { useState } from "react";
import { SlideOpen } from "./slide-open";

export type TodoItem = {
  code: string;
  name: string;
  tileTop?: string; // small line above, e.g. "was due" on a late order (D152)
  tile: string; // "Nov 26"
  tileBottom?: string; // small line below, e.g. "2026"
  tone: "red" | "orange" | "gray";
  action: string; // what to do, or (Stock to clear) why
  sub?: string; // a second, smaller part
  late?: boolean;
  harbor?: string; // "1,050 at Harbor": Dana's second question names long stock at Harbor (D69)
  detail?: string; // a small gray line under the action, e.g. the PO to ask the vendor about (D104)
  groupStart?: string; // a small heading drawn above this row, e.g. "Already expired" (D80)
  compact?: boolean; // a shorter row: expired stock has nothing to decide (D126)
  detailTone?: "red"; // the late-orders view says "Runs out Nov 26 without it" in red (D147)
};

const TILE = {
  red: "bg-red-50 text-red-900",
  orange: "bg-orange-50 text-orange-900",
  gray: "bg-neutral-100 text-neutral-700",
};

// A slimmer date tile (D135): the date stays the same size, the box around it shrinks.
const GRID = "grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3";

function TodoRow({ t }: { t: TodoItem }) {
  return (
    <li>
      <Link
        href={`/item/${encodeURIComponent(t.code)}`}
        className={`${GRID} items-center px-5 ${t.compact ? "py-1.5" : "py-2.5"} transition-colors hover:bg-navy-50`}
      >
        {/* Like a calendar page: an optional small label, the date, then year (D64). */}
        <span
          className={`flex ${t.compact ? "min-h-0 py-0.5" : "min-h-[2.75rem] py-1"} flex-col justify-center rounded-lg text-center leading-tight ${TILE[t.tone]}`}
        >
          {t.tileTop && <span className="block text-xs">{t.tileTop}</span>}
          <span className="block text-base font-semibold tabular-nums">
            {t.tile}
          </span>
          {t.tileBottom && (
            <span className="block text-sm">{t.tileBottom}</span>
          )}
        </span>
        <span className="min-w-0">
          <span className="block text-sm text-neutral-700">
            {t.name}
            {t.late && (
              <span className="ml-2 whitespace-nowrap rounded bg-yellow-50 px-1.5 py-0.5 text-sm text-yellow-900 ring-1 ring-yellow-300">
                late order
              </span>
            )}
            {t.harbor && (
              <span className="ml-2 whitespace-nowrap rounded bg-navy-50 px-1.5 py-0.5 text-sm text-navy-800 ring-1 ring-navy-100">
                {t.harbor}
              </span>
            )}
          </span>
          <span className="block text-base font-semibold text-navy-900">
            {t.action}
            {t.sub && (
              <span className="font-normal text-neutral-700"> · {t.sub}</span>
            )}
          </span>
          {t.detail && (
            <span
              className={`block text-sm ${t.detailTone === "red" ? "font-medium text-red-800" : "text-neutral-700"}`}
            >
              {t.detail}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

// One card: a title bar with a thin line under it, the rows, and links at the bottom (D59).
export function TodoSection(props: {
  title: string;
  count?: number; // drawn next to the title: the number and its list are one thing (D93)
  empty: string;
  items: TodoItem[];
  // Rows kept on the card but folded into one line that opens in place (D126).
  folded?: { label: string; items: TodoItem[] };
  footer?: React.ReactNode;
  // Replaces the title, e.g. the Runs out soon / Late orders switch (D147).
  heading?: React.ReactNode;
  // Changes when the list switches views, so the new rows fade in (D147).
  viewKey?: string;
  // The other view's rows: drawn invisibly in the same spot, so the card keeps the
  // taller view's height and nothing below it jumps when the view switches (D159).
  reserve?: TodoItem[];
}) {
  const [open, setOpen] = useState(false);
  return (
    // h-full: cards side by side end on the same line (D159).
    <section className="flex h-full flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        {props.heading ?? (
          <h2 className="flex items-center gap-2 text-lg font-semibold text-navy-900">
            {props.title}
            {props.count !== undefined && (
              <span
                aria-label={`${props.count} ${props.count === 1 ? "item" : "items"}`}
                className="rounded-full px-2.5 py-0.5 text-base font-semibold bg-navy-50 tabular-nums text-navy-800 ring-1 ring-navy-100"
              >
                {props.count}
              </span>
            )}
          </h2>
        )}
      </div>
      <div className="grid">
        {props.reserve && (
          <ul
            aria-hidden="true"
            inert
            className="invisible divide-y divide-neutral-100 [grid-area:1/1]"
          >
            {props.reserve.map((t) => (
              <TodoRow key={t.code} t={t} />
            ))}
          </ul>
        )}
        {props.items.length === 0 && !props.folded ? (
          <p className="px-5 py-4 text-base text-neutral-700 [grid-area:1/1]">
            {props.empty}
          </p>
        ) : (
          <ul
            key={props.viewKey}
            className={`divide-y divide-neutral-100 [grid-area:1/1] ${props.viewKey ? "fade-in" : ""}`}
          >
            {props.items.map((t) => [
              t.groupStart && (
                <li
                  key={`${t.code}-group`}
                  className="bg-neutral-50 px-5 py-1.5 text-sm font-medium uppercase tracking-wide text-neutral-600"
                >
                  {t.groupStart}
                </li>
              ),
              <TodoRow key={t.code} t={t} />,
            ])}
            {props.folded && (
              <li>
                <button
                  onClick={() => setOpen(!open)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between bg-neutral-50 px-5 py-2.5 text-left text-base text-neutral-700 transition-colors hover:bg-navy-50"
                >
                  <span>{props.folded.label}</span>
                  <span aria-hidden="true" className="text-navy-600">
                    {open ? "Hide ▴" : "Show ▾"}
                  </span>
                </button>
              </li>
            )}
            {props.folded && (
              <li>
                <SlideOpen open={open}>
                  <ul className="divide-y divide-neutral-100">
                    {props.folded.items.map((t) => (
                      <TodoRow key={t.code} t={t} />
                    ))}
                  </ul>
                </SlideOpen>
              </li>
            )}
          </ul>
        )}
      </div>
      {props.footer && (
        <div className="mt-auto border-t border-neutral-100 px-5 py-3">
          {props.footer}
        </div>
      )}
    </section>
  );
}

// Run-out dates on a month calendar (D129, D133): one month at a time with ‹ › like any
// calendar app, opening on this month. Run-out days are tinted (yellow when only a late PO
// covers it, like the "late order" tag); tap a day to see the item and open it.
export type CalendarItem = {
  code: string;
  name: string;
  date: string; // ISO run-out date
  late: boolean;
};

const DAY_MS = 86_400_000;
const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);
const short = (s: string) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export function RunOutCalendar({
  items,
  today,
}: {
  items: CalendarItem[];
  today: string;
}) {
  // Months counted from this month: 0 = this month, 1 = next month.
  const [offset, setOffset] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1); // which way the last month change went
  const [picked, setPicked] = useState<string | null>(null);
  // The last day picked stays in the panel while it slides shut, so it doesn't go blank first.
  const [last, setLast] = useState<string | null>(null);
  const t = new Date(today + "T00:00:00Z");
  const first = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + offset, 1);
  const month = new Date(first);
  const daysIn = new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const lead = month.getUTCDay(); // weeks start on Sunday, as US calendars do
  const cells: (string | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: daysIn }, (_, i) => isoDay(first + i * DAY_MS)),
  ];
  const byDay = new Map<string, CalendarItem[]>();
  for (const it of items)
    byDay.set(it.date, [...(byDay.get(it.date) ?? []), it]);
  const shown = last ? (byDay.get(last) ?? []) : [];
  const title = month.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const go = (d: 1 | -1) => {
    setOffset(offset + d);
    setDir(d);
    setPicked(null);
  };

  return (
    // No title: the month line and the legend say what it is (D137).
    <section
      aria-label="Run-out dates"
      className="overflow-hidden rounded-xl border border-neutral-200 bg-white px-5 py-3 shadow-sm"
    >
      <div className="flex items-center justify-between">
        <button
          onClick={() => go(-1)}
          aria-label="Previous month"
          className="flex h-9 w-9 items-center justify-center rounded-md text-xl text-navy-800 hover:bg-navy-50"
        >
          ‹
        </button>
        <span
          className="text-base font-medium text-navy-900"
          aria-live="polite"
        >
          {title}
        </span>
        <button
          onClick={() => go(1)}
          aria-label="Next month"
          className="flex h-9 w-9 items-center justify-center rounded-md text-xl text-navy-800 hover:bg-navy-50"
        >
          ›
        </button>
      </div>
      <div
        key={offset}
        className={`mt-1 grid grid-cols-7 gap-0.5 text-center text-sm ${offset === 0 && dir === 1 ? "" : dir === 1 ? "slide-from-right" : "slide-from-left"}`}
        role="group"
        aria-label={`Run-out dates, ${title}`}
      >
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="text-neutral-600" aria-hidden="true">
            {d}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const marks = byDay.get(d);
          const label = String(Number(d.slice(8)));
          const isToday = d === today;
          if (!marks)
            return (
              <span
                key={d}
                className={`rounded py-1 ${d < today ? "text-neutral-400" : "text-neutral-700"} ${isToday ? "ring-1 ring-navy-800" : ""}`}
              >
                {label}
              </span>
            );
          const late = marks.every((m) => m.late);
          return (
            <button
              key={d}
              onClick={() => {
                setPicked(picked === d ? null : d);
                setLast(d);
              }}
              aria-pressed={picked === d}
              aria-label={`${short(d)}: ${marks.map((m) => m.name).join(", ")}`}
              className={`rounded py-1 font-semibold transition-colors ${late ? "bg-yellow-100 text-yellow-900 hover:bg-yellow-200" : "bg-red-100 text-red-900 hover:bg-red-200"} ${picked === d || isToday ? "ring-2 ring-navy-800" : ""}`}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-neutral-600">
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm bg-red-100" />
          runs out
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm bg-yellow-100" />
          late order
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm ring-1 ring-navy-800" />
          today
        </span>
      </p>
      {/* The picked day's items slide open in a small panel, one row each, so several
          items on one day still read cleanly (D138). The day itself is already marked on the
          calendar, so the panel doesn't repeat it (D139). */}
      <SlideOpen open={picked !== null && shown.length > 0}>
        <div className="mt-3 overflow-hidden rounded-lg bg-neutral-50 ring-1 ring-neutral-200">
          {/* Picking another day while it's open fades the new items in (D146). */}
          <div key={last ?? ""} className="fade-in">
            <ul className="divide-y divide-neutral-200">
              {shown.map((m) => (
                <li key={m.code}>
                  <Link
                    href={`/item/${encodeURIComponent(m.code)}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 transition-colors hover:bg-navy-50"
                  >
                    <span className="min-w-0">
                      <span className="block text-base text-navy-800">
                        {m.name}
                      </span>
                      <span className="flex items-center gap-2 text-sm text-neutral-600">
                        {m.code}
                        {m.late && (
                          <span className="rounded bg-yellow-50 px-1.5 text-yellow-900 ring-1 ring-yellow-300">
                            late order
                          </span>
                        )}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-lg text-navy-600">
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </SlideOpen>
    </section>
  );
}
