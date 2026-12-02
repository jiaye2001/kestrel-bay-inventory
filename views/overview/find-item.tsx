"use client";
// "Find an item" in the overview's side column.
import Link from "next/link";
import { StatusTag } from "@/views/shared/status";
import type { AllItemRow } from "@/views/rows/types";
import { filterItems } from "@/views/tables/filter-items";
import { itemHref } from "@/views/shared/item-href";

// Find an item from the side column: type, and matches show right under the box (D65).
// Categories and the full table are one click away ("View all").
export function FindItem(props: {
  rows: AllItemRow[];
  filter: string;
  setFilter: (v: string) => void;
  onSeeAll: () => void;
}) {
  // Just the box: categories live in the full table ("View all"), so this card stays calm (D65, D68).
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
          View all {props.rows.length} →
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
                href={itemHref(r.code, "home")}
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
