"use client";
// The Monday overview as a to-do list (D55): a date tile on the left (when it runs out, or
// when stock starts to expire unsold), the item, and one thing to do. The why is one click
// away, on the item page.
// Words that would repeat on every row ("runs out", "Discount or dump") sit once in the
// card title instead (D57, D59).
import Link from "next/link";
import { useState } from "react";
import { telHref } from "./format";

export type TodoItem = {
  code: string;
  name: string;
  tileTop?: string; // small line above, e.g. "Thu" or "loss from"
  tile: string; // "Nov 26"
  tileBottom?: string; // small line below, e.g. "2026"
  tone: "red" | "orange";
  action: string; // what to do, or (Stuck with) why
  sub?: string; // a second, smaller part
  late?: boolean;
  harbor?: string; // "1,050 at Harbor": Dana's second question names long stock at Harbor (D69)
  amount?: string; // money at stake, right-aligned so rows compare at a glance (D76)
};

const TILE = {
  red: "bg-red-50 text-red-900",
  orange: "bg-orange-50 text-orange-900",
};

const GRID = "grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-3";

function TodoRow({ t }: { t: TodoItem }) {
  return (
    <li>
      <Link
        href={`/item/${encodeURIComponent(t.code)}`}
        className={`${GRID} items-center px-5 py-3 transition-colors hover:bg-navy-50`}
      >
        {/* Like a calendar page: weekday (or "loss from"), date, year (D64). */}
        <span
          className={`flex min-h-[3.75rem] flex-col justify-center rounded-lg py-1.5 text-center leading-tight ${TILE[t.tone]}`}
        >
          {t.tileTop && (
            <span className="block text-xs font-medium uppercase tracking-wide">
              {t.tileTop}
            </span>
          )}
          <span className="block text-base font-semibold tabular-nums">
            {t.tile}
          </span>
          {t.tileBottom && (
            <span className="block text-xs">{t.tileBottom}</span>
          )}
        </span>
        <span className="min-w-0">
          <span className="block text-sm text-neutral-600">
            {t.name}
            {t.late && (
              <span className="ml-2 whitespace-nowrap rounded bg-yellow-50 px-1.5 py-0.5 text-xs text-yellow-900 ring-1 ring-yellow-300">
                late order
              </span>
            )}
            {t.harbor && (
              <span className="ml-2 whitespace-nowrap rounded bg-navy-50 px-1.5 py-0.5 text-xs text-navy-800 ring-1 ring-navy-100">
                {t.harbor}
              </span>
            )}
          </span>
          <span className="block text-base font-semibold text-navy-900">
            {t.action}
            {t.sub && (
              <span className="font-normal text-neutral-600"> · {t.sub}</span>
            )}
          </span>
        </span>
        <span className="whitespace-nowrap text-right text-base font-semibold tabular-nums text-orange-900">
          {t.amount}
        </span>
      </Link>
    </li>
  );
}

// One card: a title bar with a thin line under it, the rows, and links at the bottom (D59).
export function TodoSection(props: {
  title: string;
  right: string;
  empty: string;
  items: TodoItem[];
  footer?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-100 px-5 py-3">
        <h2 className="text-lg font-semibold text-navy-900">{props.title}</h2>
        <span className="text-sm text-neutral-500">{props.right}</span>
      </div>
      {props.items.length === 0 ? (
        <p className="px-5 py-4 text-base text-neutral-600">{props.empty}</p>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {props.items.map((t) => (
            <TodoRow key={t.code} t={t} />
          ))}
        </ul>
      )}
      {props.footer && (
        <div className="mt-auto border-t border-neutral-100 px-5 py-3">
          {props.footer}
        </div>
      )}
    </section>
  );
}

// What Dana already told the app: greyed and crossed out, like a checked-off to-do (D55).
// Shows three; the rest open in place, so the column doesn't grow without end (D63).
export function DoneSection({
  items,
}: {
  items: { code: string; name: string; said: string; note: string }[];
}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, 3);
  return (
    <section className="rounded-xl border border-neutral-200 bg-white px-5 py-3 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-neutral-600">✓ Done</h2>
        <span className="text-sm text-neutral-500">
          {items.length === 0 ? "Nothing yet" : `${items.length}`}
        </span>
      </div>
      {items.length > 0 && (
        <ul className="divide-y divide-neutral-100">
          {shown.map((d) => (
            <li key={d.code + d.said}>
              <Link
                href={`/item/${encodeURIComponent(d.code)}`}
                className="-mx-2 block rounded-md px-2 py-2 transition-colors hover:bg-navy-50"
              >
                <span className="text-neutral-500 line-through">{d.name}</span>
                <span className="block text-sm text-green-800">
                  {d.said}
                  {d.note && (
                    <span className="text-neutral-600">
                      {" "}
                      · &ldquo;{d.note}&rdquo;
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {items.length > 3 && (
        <button
          onClick={() => setAll(!all)}
          className="mt-1 text-sm text-navy-600 hover:underline"
        >
          {all ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </section>
  );
}

export type Vendor = {
  code: string;
  name: string;
  region: string;
  leadWeeks: number;
  phone: string | null;
  email: string | null;
};

// Who to call: the five vendors, their real lead time, and tap-to-call / tap-to-email (D61).
export function VendorsPanel({ vendors }: { vendors: Vendor[] }) {
  return (
    <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      <h2 className="border-b border-neutral-100 px-5 py-3 text-lg font-semibold text-navy-900">
        Vendors
      </h2>
      <ul className="divide-y divide-neutral-100">
        {vendors.map((v) => (
          <li key={v.code} className="px-5 py-2.5">
            <p className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-navy-900">{v.name}</span>
              <span className="whitespace-nowrap text-sm text-neutral-500">
                {v.region} · {v.leadWeeks} wk
              </span>
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm">
              {v.phone && (
                <a
                  href={telHref(v.phone)}
                  className="text-navy-600 hover:underline"
                >
                  {v.phone}
                </a>
              )}
              {v.email && (
                <a
                  href={`mailto:${v.email}`}
                  className="truncate text-navy-600 hover:underline"
                >
                  {v.email}
                </a>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
