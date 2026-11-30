"use client";
// "I've handled this": Dana tells the app something it doesn't know yet.
// Two choices (decision D12):
//   1. "I ordered it": quantity + order date. Counted as on the way,
//      arriving order date + real lead time. A matching BlueTide PO replaces it later.
//   2. "I know about it": no numbers change; the item moves to Handled for 7 days.
// DRAFT: saves to the page only. The database comes next.
import { useState } from "react";

type Saved =
  | { kind: "ordered"; qty: number; orderDate: string; note: string }
  | { kind: "know"; note: string };

const addDays = (iso: string, days: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const day = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

export default function HandledForm(props: {
  code: string;
  unit: string;
  leadWeeks: number;
  vendor: string;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);

  return (
    <>
      {saved ? (
        <SavedNote saved={saved} {...props} onUndo={() => setSaved(null)} />
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white transition-colors duration-300 hover:bg-navy-900 active:scale-[0.98]"
        >
          I&apos;ve handled this
        </button>
      )}
      {open && (
        <Dialog
          {...props}
          onClose={() => setOpen(false)}
          onSave={(s) => {
            setSaved(s);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function SavedNote(props: {
  saved: Saved;
  unit: string;
  leadWeeks: number;
  today: string;
  onUndo: () => void;
}) {
  const s = props.saved;
  return (
    <div className="tab-fade max-w-sm rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900 ring-1 ring-green-200">
      {s.kind === "ordered" ? (
        <p>
          <b>Phone order:</b> {s.qty.toLocaleString("en-US")} {props.unit}, ordered {day(s.orderDate)}. Counted as on
          the way, arriving around <b>{day(addDays(s.orderDate, props.leadWeeks * 7))}</b>.
        </p>
      ) : (
        <p>
          <b>Marked as handled</b> until {day(addDays(props.today, 7))}. Numbers don&apos;t change.
        </p>
      )}
      {s.note && <p className="mt-1 text-green-800">Note: {s.note}</p>}
      <button onClick={props.onUndo} className="mt-1 text-xs font-medium text-navy-600 underline">
        {s.kind === "ordered" ? "Delete this phone order" : "Undo"}
      </button>
    </div>
  );
}

function Dialog(props: {
  code: string;
  unit: string;
  leadWeeks: number;
  vendor: string;
  today: string;
  onClose: () => void;
  onSave: (s: Saved) => void;
}) {
  const [kind, setKind] = useState<"ordered" | "know">("ordered");
  const [qty, setQty] = useState("");
  const [orderDate, setOrderDate] = useState(props.today);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const qtyNum = Number(qty);
  const arrival = orderDate ? addDays(orderDate, props.leadWeeks * 7) : "";

  function save() {
    if (kind === "ordered") {
      if (!qty || !Number.isFinite(qtyNum) || qtyNum <= 0) return setError(`Enter how many ${props.unit} you ordered.`);
      if (!orderDate) return setError("Enter the day you ordered.");
      if (orderDate > props.today) return setError("The order date can't be after today.");
      props.onSave({ kind, qty: qtyNum, orderDate, note: note.trim() });
    } else {
      props.onSave({ kind, note: note.trim() });
    }
  }

  return (
    // In-flow overlay: dims the page and centers the form (bottom sheet on phone).
    <div
      className="tab-fade fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center"
      onClick={props.onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="handled-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <h2 id="handled-title" className="text-lg font-semibold text-navy-900">
          I&apos;ve handled {props.code}
        </h2>
        <p className="mt-0.5 text-sm text-neutral-500">Tell the app something BlueTide doesn&apos;t know yet.</p>

        <fieldset className="mt-4 space-y-2">
          <Option
            checked={kind === "ordered"}
            onChange={() => setKind("ordered")}
            title="I ordered it"
            hint="By phone or email, not in BlueTide yet."
          />
          <Option
            checked={kind === "know"}
            onChange={() => setKind("know")}
            title="I know about it, no order needed"
            hint="Hides it from the lists for 7 days. Numbers don't change."
          />
        </fieldset>

        {kind === "ordered" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="text-neutral-600">How many ({props.unit})</span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                value={qty}
                onChange={(e) => {
                  setQty(e.target.value);
                  setError("");
                }}
                className="mt-1 w-full rounded-md px-2 py-1.5 ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
              />
            </label>
            <label className="text-sm">
              <span className="text-neutral-600">Day you ordered</span>
              <input
                type="date"
                max={props.today}
                value={orderDate}
                onChange={(e) => {
                  setOrderDate(e.target.value);
                  setError("");
                }}
                className="mt-1 w-full rounded-md px-2 py-1.5 ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
              />
            </label>
            {arrival && (
              <p className="col-span-2 rounded-md bg-navy-50 px-3 py-2 text-sm text-navy-900">
                Counted as on the way, arriving around <b>{day(arrival)}</b> (ordered + {props.leadWeeks} weeks for{" "}
                {props.vendor}). When the PO shows up in BlueTide, it replaces this one automatically.
              </p>
            )}
          </div>
        )}

        <label className="mt-4 block text-sm">
          <span className="text-neutral-600">Note (optional)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Called Bien Xanh, confirming by email"
            className="mt-1 w-full rounded-md px-2 py-1.5 ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </label>

        {error && <p className="mt-2 text-sm text-red-700">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={props.onClose}
            className="rounded-lg px-4 py-2 text-sm text-neutral-700 ring-1 ring-neutral-300 transition-colors duration-300 hover:bg-neutral-50"
          >
            Cancel
          </button>
          <button
            onClick={save}
            className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-medium text-white transition-colors duration-300 hover:bg-navy-900 active:scale-[0.98]"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function Option(props: { checked: boolean; onChange: () => void; title: string; hint: string }) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg p-3 ring-1 transition-colors duration-300 ${
        props.checked ? "bg-navy-50 ring-navy-600" : "ring-neutral-200 hover:bg-neutral-50"
      }`}
    >
      <input type="radio" checked={props.checked} onChange={props.onChange} className="mt-1 accent-navy-800" />
      <span>
        <span className="block text-sm font-medium">{props.title}</span>
        <span className="block text-xs text-neutral-500">{props.hint}</span>
      </span>
    </label>
  );
}
