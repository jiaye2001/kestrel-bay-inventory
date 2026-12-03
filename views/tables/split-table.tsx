"use client";
// A table with the to-do rows on top and the rows Dana already handled folded under Done.
import { useState } from "react";
import { SlideOpen } from "@/views/shared/slide-open";
import { type Head, type TableGroup, Table } from "./table";

// To-do rows on top; rows Dana already handled in a collapsed "Done" block below (D34, D55).
export function SplitTable<T extends { handled: string | null }>(props: {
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
          {done.length ? "All items handled." : props.empty}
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
            {/* On a phone the cards reach the group's edges, as wide as the cards above,
                so their labels fit on one line (D203). */}
            <div className="-mx-3 mt-2 opacity-75 sm:mx-0">
              <Table head={props.head} groups={props.toGroups(done)} />
            </div>
          </SlideOpen>
        </div>
      )}
    </>
  );
}
