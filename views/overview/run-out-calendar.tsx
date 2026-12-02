"use client";
// The run-out calendar in the overview's side column: which day each item runs out.
import Link from "next/link";
import { useState } from "react";
import { day } from "@/views/shared/format";
import { SlideOpen } from "@/views/shared/slide-open";
import { itemHref } from "@/views/shared/item-href";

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
              aria-label={`${day(d)}: ${marks.map((m) => m.name).join(", ")}`}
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
                    href={itemHref(m.code, "home")}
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
