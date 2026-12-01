"use client";
// What Dana told the app about this item, with a way to take it back (D12).
import { useTransition } from "react";
import { notThisOne, removeHandled } from "@/app/actions";
import type { ItemResult } from "@/model/calc";
import { HANDLED_DAYS } from "@/model/config";
import { addDays, day, num } from "./format";

export default function HandledNotes({ r }: { r: ItemResult }) {
  const [pending, start] = useTransition();
  const phone = r.incoming.filter((i) => i.source === "phone");
  if (!phone.length && !r.matches.length && !r.handledNote) return null;

  const button = (label: string, run: () => Promise<void>) => (
    <button
      disabled={pending}
      onClick={() => start(run)}
      className="ml-2 text-sm font-medium text-navy-600 underline disabled:opacity-50"
    >
      {label}
    </button>
  );

  return (
    <div className="fade-in mt-3 space-y-1 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900 ring-1 ring-green-200">
      {phone.map((p) => (
        <p key={p.handledId}>
          <b>Phone order:</b> {num(p.qty)} {r.unit}, ordered {day(p.ordered)}.
          Counted as on the way, arriving around <b>{day(p.estimate)}</b>.
          {button("Delete this phone order", () => removeHandled(p.handledId!))}
        </p>
      ))}
      {r.matches.map((m) => (
        <p key={m.handledId}>
          <b>Your phone order is now in BlueTide</b> as {m.po} (ordered{" "}
          {day(m.poOrdered)}), so it&apos;s only counted once.
          {button("Not this one", () => notThisOne(m.handledId, m.po))}
        </p>
      ))}
      {r.handledNote && (
        <p>
          <b>You marked this as handled</b> on {day(r.handledNote.handledOn)}.
          In Done on the Monday screen until{" "}
          {day(addDays(r.handledNote.handledOn, HANDLED_DAYS))}. Numbers
          don&apos;t change.
          {r.handledNote.note && <> Note: {r.handledNote.note}</>}
          {button("Undo", () => removeHandled(r.handledNote!.id))}
        </p>
      )}
    </div>
  );
}
