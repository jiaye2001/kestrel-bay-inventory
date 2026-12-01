"use client";
// "I've handled this": Dana tells the app something it doesn't know yet.
// Two choices (decision D12):
//   1. "I ordered it": quantity + order date. Counted as on the way,
//      arriving order date + real lead time. A matching BlueTide PO replaces it later.
//   2. "I know about it": no numbers change; the item moves to Handled for 7 days.
// Saves through a Server Action (app/actions.ts); the page then redraws with new numbers.
import { useState, useTransition } from "react";
import { saveHandled } from "@/app/actions";

const addDays = (iso: string, days: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const day = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

// Ask before saving when a quantity is more than this many weeks of sales (likely an extra zero).
const BIG_ORDER_WEEKS = 26;

type Props = {
  code: string;
  unit: string; // "cases" or "lb": each item in its own selling unit (D9)
  leadWeeks: number;
  vendor: string;
  today: string;
  weekly: number; // usual weekly sales, for the "is that right?" check
  phoneOrders: { qty: number; ordered: string }[]; // already recorded for this item
  canOrder: boolean; // false for old-system / discontinued items: only "I know about it"
  alreadyHandled: boolean; // something is already recorded: the button gets quieter (D35)
};

export default function HandledForm(props: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Before: a strong "I've handled this". After: a quiet "Add another…", so the
          page doesn't look like it still needs handling (D35). */}
      <button
        onClick={() => setOpen(true)}
        className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-300 active:scale-[0.98] ${
          props.alreadyHandled
            ? "bg-white text-navy-800 ring-1 ring-navy-600 hover:bg-navy-50"
            : "bg-navy-800 text-white hover:bg-navy-900"
        }`}
      >
        {props.alreadyHandled
          ? props.canOrder
            ? "Add another order or note"
            : "Add another note"
          : "I've handled this"}
      </button>
      {open && <Dialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function Dialog(props: Props & { onClose: () => void }) {
  const [kind, setKind] = useState<"ordered" | "know">(
    props.canOrder ? "ordered" : "know",
  );
  const [qty, setQty] = useState("");
  const [orderDate, setOrderDate] = useState(props.today);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const [confirmBig, setConfirmBig] = useState(false); // second click = "yes, that many"

  const qtyNum = Number(qty);
  const arrival = orderDate ? addDays(orderDate, props.leadWeeks * 7) : "";
  const weeksOfSales =
    props.weekly > 0 && qtyNum > 0 ? Math.round(qtyNum / props.weekly) : null;
  const bigWeeks =
    weeksOfSales !== null && weeksOfSales > BIG_ORDER_WEEKS
      ? weeksOfSales
      : null;

  function save() {
    // Check here for a quick answer; the server checks again (app/actions.ts).
    if (kind === "ordered") {
      if (!qty || !Number.isInteger(qtyNum) || qtyNum <= 0)
        return setError(
          `Enter how many ${props.unit} you ordered, as a whole number.`,
        );
      if (!orderDate) return setError("Enter the day you ordered.");
      if (orderDate > props.today)
        return setError("The order date can't be after today.");
      if (bigWeeks !== null && !confirmBig) return setConfirmBig(true);
    }
    startSaving(async () => {
      const result = await saveHandled({
        itemCode: props.code,
        kind,
        qty: qtyNum,
        orderDate,
        note,
      });
      if (result.ok) props.onClose();
      else setError(result.error);
    });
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
          {props.alreadyHandled
            ? `Add to ${props.code}`
            : `I've handled ${props.code}`}
        </h2>
        <p className="mt-0.5 text-sm text-neutral-600">
          Tell the app something BlueTide doesn&apos;t know yet.
        </p>

        <fieldset className="mt-4 space-y-2">
          {props.canOrder && (
            <Option
              checked={kind === "ordered"}
              onChange={() => setKind("ordered")}
              title="I ordered it"
              hint="By phone or email, not in BlueTide yet."
            />
          )}
          <Option
            checked={kind === "know"}
            onChange={() => setKind("know")}
            title="I know about it, no order needed"
            hint="Moves it to the 'already handled' list for 7 days. Numbers don't change. Use it for stock you've already dealt with, like expired cases thrown out that BlueTide still shows."
          />
        </fieldset>

        {kind === "ordered" && props.phoneOrders.length > 0 && (
          <p className="mt-4 rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
            You already recorded{" "}
            {props.phoneOrders
              .map(
                (p) =>
                  `${p.qty.toLocaleString("en-US")} ${props.unit} on ${day(p.ordered)}`,
              )
              .join(" and ")}
            . Only save if this is another, separate order.
          </p>
        )}

        {kind === "ordered" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="text-neutral-600">How many ({props.unit})</span>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={qty}
                onChange={(e) => {
                  setQty(e.target.value);
                  setError("");
                  setConfirmBig(false);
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
                Counted as on the way, arriving around <b>{day(arrival)}</b>{" "}
                (ordered + {props.leadWeeks} weeks for {props.vendor}). When the
                PO shows up in BlueTide, it replaces this one automatically.
              </p>
            )}
          </div>
        )}

        <label className="mt-4 block text-sm">
          <span className="text-neutral-600">Note (optional)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              kind === "ordered"
                ? `Called ${props.vendor.split(" (")[0]}, confirming by email`
                : "Thrown out, waiting for the write-off in BlueTide"
            }
            className="mt-1 w-full rounded-md px-2 py-1.5 ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
          />
        </label>

        {confirmBig && bigWeeks !== null && (
          <p className="mt-2 rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
            That&apos;s about {bigWeeks} weeks of sales (
            {props.weekly.toLocaleString("en-US")} {props.unit} a week). Is that
            right? Press Save again to confirm.
          </p>
        )}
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
            disabled={saving}
            className="rounded-lg bg-navy-800 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white transition-colors duration-300 hover:bg-navy-900 active:scale-[0.98]"
          >
            {saving ? "Saving…" : confirmBig ? "Yes, save" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Option(props: {
  checked: boolean;
  onChange: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg p-3 ring-1 transition-colors duration-300 ${
        props.checked
          ? "bg-navy-50 ring-navy-600"
          : "ring-neutral-200 hover:bg-neutral-50"
      }`}
    >
      <input
        type="radio"
        checked={props.checked}
        onChange={props.onChange}
        className="mt-1 accent-navy-800"
      />
      <span>
        <span className="block text-sm font-medium">{props.title}</span>
        <span className="block text-sm text-neutral-600">{props.hint}</span>
      </span>
    </label>
  );
}
