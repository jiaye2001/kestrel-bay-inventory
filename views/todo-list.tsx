"use client";
// The Monday overview as a to-do list (D55): a date tile on the left (when it runs out, or
// when stock starts to expire unsold), the item, and one thing to do. The why is one click
// away, on the item page.
// Words that would repeat on every row ("runs out", "Discount or dump") sit once in the
// card title instead (D57, D59).
import Link from "next/link";
import { useState } from "react";
import ContactLinks from "./contact-links";

export type TodoItem = {
  code: string;
  name: string;
  tileTop?: string; // small line above, e.g. "Thu" or "loss from"
  tile: string; // "Nov 26"
  tileBottom?: string; // small line below, e.g. "2026"
  tone: "red" | "orange" | "gray";
  action: string; // what to do, or (Stock to clear) why
  sub?: string; // a second, smaller part
  late?: boolean;
  harbor?: string; // "1,050 at Harbor": Dana's second question names long stock at Harbor (D69)
  detail?: string; // a small gray line under the action, e.g. the PO to ask the vendor about (D104)
  groupStart?: string; // a small heading drawn above this row, e.g. "Already expired" (D80)
};

const TILE = {
  red: "bg-red-50 text-red-900",
  orange: "bg-orange-50 text-orange-900",
  gray: "bg-neutral-100 text-neutral-700",
};

const GRID = "grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3";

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
            <span className="block text-sm font-medium uppercase tracking-wide">
              {t.tileTop}
            </span>
          )}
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
            <span className="block text-sm text-neutral-700">{t.detail}</span>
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
  footer?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-100 px-5 py-3">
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
      </div>
      {props.items.length === 0 ? (
        <p className="px-5 py-4 text-base text-neutral-700">{props.empty}</p>
      ) : (
        <ul className="divide-y divide-neutral-100">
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
// One line each, five before "Show all", so the side column stays short (D83). A note Dana
// typed gets a second small line, so whoever covers for her sees it (D84).
const DONE_SHOWN = 5;

export function DoneSection({
  items,
}: {
  items: { code: string; name: string; said: string; note: string }[];
}) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, DONE_SHOWN);
  return (
    <section className="rounded-xl border border-neutral-200 bg-white px-5 py-3 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-neutral-700">✓ Done</h2>
        <span className="text-sm text-neutral-600">
          {items.length === 0 ? "Nothing yet" : `${items.length}`}
        </span>
      </div>
      {items.length > 0 && (
        <ul className="mt-1 divide-y divide-neutral-100">
          {shown.map((d) => (
            <li key={d.code + d.said}>
              <Link
                href={`/item/${encodeURIComponent(d.code)}`}
                className="-mx-2 block rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-navy-50"
              >
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate text-neutral-500 line-through">
                    {d.name}
                  </span>
                  <span className="shrink-0 text-green-800">· {d.said}</span>
                </span>
                {d.note && (
                  <span className="block truncate text-neutral-700">
                    &ldquo;{d.note}&rdquo;
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {items.length > DONE_SHOWN && (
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
              <span className="whitespace-nowrap text-sm text-neutral-600">
                {v.region} · {v.leadWeeks} wk
              </span>
            </p>
            <p className="text-sm">
              <ContactLinks phone={v.phone} email={v.email} stacked />
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
