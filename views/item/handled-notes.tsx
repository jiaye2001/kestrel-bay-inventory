"use client";
// What Dana told the app about this item, with a way to take it back (D12).
import { useTransition } from "react";
import { notThisOne, removeHandled } from "@/app/actions";
import type { ItemResult } from "@/model/calc";
import { HANDLED_DAYS } from "@/model/config";
import { addDays, day, num } from "@/views/shared/format";
import { unitFor } from "@/views/item/wording";
import { splitNote } from "@/views/rows/handled-note";

export default function HandledNotes({ r }: { r: ItemResult }) {
  const [pending, start] = useTransition();
  const phone = r.incoming.filter((i) => i.source === "phone");
  if (!phone.length && !r.matches.length && !r.handledNote) return null;

  const link = (label: string, run: () => Promise<void>) => (
    <button
      disabled={pending}
      onClick={() => start(run)}
      className="text-sm font-medium text-navy-600 underline disabled:opacity-50"
    >
      {label}
    </button>
  );
  // One row per entry: what was done, the details, one link (D174). No "Handled" heading:
  // the first label already says it, and the two read as a repeat.
  const rows: {
    key: string;
    label: string;
    detail: string;
    action: React.ReactNode;
  }[] = [
    ...phone.map((p) => ({
      key: `p${p.handledId}`,
      label: "Phone order",
      // The note Dana typed shows here too, as on a Handled, no order row (D205).
      detail: `${num(p.qty)} ${unitFor(p.qty, r.unit)}, ordered ${day(p.ordered)} · arrives ${day(p.estimate)}${p.note ? ` · ${p.note}` : ""}`,
      action: link("Delete", () => removeHandled(p.handledId!)),
    })),
    ...r.matches.map((m) => ({
      key: `m${m.handledId}`,
      label: "Phone order",
      detail: `now in BlueTide as ${m.po} (ordered ${day(m.poOrdered)}), counted once`,
      action: link("Not this one", () => notThisOne(m.handledId, m.po)),
    })),
    ...(r.handledNote
      ? [
          (() => {
            const n = r.handledNote!;
            const { label, rest } = splitNote(n.note);
            return {
              key: `h${n.id}`,
              label,
              detail: `${day(n.handledOn)} · back on the list ${day(addDays(n.handledOn, HANDLED_DAYS))}${rest ? ` · ${rest}` : ""}`,
              action: link("Undo", () => removeHandled(n.id)),
            };
          })(),
        ]
      : []),
  ];

  return (
    <div className="fade-in mt-3 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-900 ring-1 ring-green-200">
      <div className="grid grid-cols-[max-content_minmax(0,1fr)_max-content] gap-x-4 gap-y-1">
        {rows.map((row) => (
          <div key={row.key} className="contents">
            <span className="font-medium">{row.label}</span>
            <span>{row.detail}</span>
            <span>{row.action}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
