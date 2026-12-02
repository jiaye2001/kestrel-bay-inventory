"use client";
// "I've handled this": Dana tells the app something it doesn't know yet.
// Two choices (decision D29):
//   1. "Order placed": quantity + order date. Counted as on order,
//      arriving order date + real lead time. A matching BlueTide PO replaces it later.
//   2. "Handled, no order": no numbers change; the item moves to Done for HANDLED_DAYS days.
// Items that need nothing ("OK") only get the phone order part: there is nothing to hide
// from a to-do list, so "Handled, no order" would do nothing (D150).
// Saves through a Server Action (app/actions.ts); the page then redraws with new numbers.
import { useState, useTransition } from "react";
import { saveHandled } from "@/app/actions";
import {
  BIG_ORDER_WEEKS,
  HANDLED_DAYS,
  MAX_PHONE_ORDER_AGE_DAYS,
} from "@/model/config";
import { addDays, day } from "@/views/shared/format";
import InfoTip from "@/views/shared/info-tip";
import { MOVE_OUT_OF_HARBOR, QUICK_PICKS } from "@/views/rows/handled-note";

type Props = {
  code: string;
  name: string; // shown as the title: the name means more to Dana than the code
  unit: string; // "cases" or "lb": each item in its own selling unit (D9)
  lbPerCase: number | null; // from the pack size; lets Dana type the other unit (D62)
  leadWeeks: number;
  vendorName: string; // "Bien Xanh"
  today: string;
  weekly: number; // usual weekly sales, for the "is that right?" check
  suggested: number; // the least to order; any amount is fine (D112, D118)
  lastsTo: string; // the suggested amount lasts to this day
  weeksAfter: number[]; // the forecast for the weeks past lastsTo (D118)
  phoneOrders: { qty: number; ordered: string }[]; // already recorded for this item
  canOrder: boolean; // false for old-system, discontinued and Stock to clear items: only "No order needed"
  alreadyHandled: boolean; // something is already recorded: the button gets quieter (D35)
  stuck: boolean; // Stock to clear: the note is about discounting or dumping
  phoneOnly: boolean; // OK items: just "Add a phone order", no two-way switch (D150)
  latePo: string | null; // "PO-260394" when the item depends on a late order (D150)
  atHarbor: boolean; // Stock to clear with stock at Harbor: offer "Moving out of Harbor" (D151)
};

export default function HandledForm(props: Props) {
  const [open, setOpen] = useState(false);
  // An OK item that can't be ordered (old or discontinued, no stock): nothing to tell.
  if (props.phoneOnly && !props.canOrder) return null;

  return (
    <>
      {/* Before: a strong "I've handled this". After: a quiet "Add another…", so the
          page doesn't look like it still needs handling (D35). */}
      <button
        onClick={() => setOpen(true)}
        className={`min-h-11 w-full rounded-lg px-4 py-2 text-base font-medium transition-colors duration-300 active:scale-[0.98] sm:min-h-0 sm:w-auto sm:text-sm ${
          props.alreadyHandled
            ? "bg-white text-navy-800 ring-1 ring-navy-600 hover:bg-navy-50"
            : "bg-navy-800 text-white hover:bg-navy-900"
        }`}
      >
        {props.phoneOnly
          ? props.alreadyHandled
            ? "Add another phone order"
            : "Add a phone order"
          : props.alreadyHandled
            ? props.canOrder
              ? "Add another order or note"
              : "Add another note"
            : "Mark as handled"}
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
  const [noteOpen, setNoteOpen] = useState(false);
  // Stock to clear: one tap says what Dana did; saved at the start of the note (D151).
  const [did, setDid] = useState<string | null>(null);
  const didOptions = QUICK_PICKS.filter(
    (q) => props.atHarbor || q !== MOVE_OUT_OF_HARBOR,
  );
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  const [confirmBig, setConfirmBig] = useState(false); // second click = "yes, that many"

  // Dana can type cases or pounds; the app converts to the item's own unit with the
  // pack size and rounds to a whole unit, the same math as the item page (D30, D62).
  const [entryUnit, setEntryUnit] = useState(props.unit);
  const otherUnit = props.unit === "cases" ? "lb" : "cases";
  const entered = Number(qty);
  const converted = entryUnit !== props.unit && props.lbPerCase !== null;
  const qtyNum = !converted
    ? entered
    : props.unit === "cases"
      ? Math.round(entered / props.lbPerCase!)
      : Math.round(entered * props.lbPerCase!);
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
      if (!qty || !Number.isInteger(entered) || entered <= 0)
        return setError(`Enter the quantity in whole ${entryUnit}.`);
      if (qtyNum <= 0)
        return setError(
          `Less than one ${props.unit === "cases" ? "case" : "lb"}.`,
        );
      if (!orderDate) return setError("Enter the order date.");
      if (orderDate > props.today)
        return setError("Order date cannot be after today.");
      if (bigWeeks !== null && !confirmBig) return setConfirmBig(true);
    }
    startSaving(async () => {
      const result = await saveHandled({
        itemCode: props.code,
        kind,
        qty: qtyNum,
        orderDate,
        // Keep what Dana actually typed, so the conversion can be checked later.
        note: [
          kind === "know" && did ? `${did}.` : "",
          note,
          converted
            ? `Entered as ${entered.toLocaleString("en-US")} ${entryUnit}.`
            : "",
        ]
          .filter(Boolean)
          .join(" "),
      });
      if (result.ok) props.onClose();
      else setError(result.error);
    });
  }

  return (
    // In-flow overlay: dims the page and centers the form (bottom sheet on phone).
    <div
      className="fade-in fixed inset-0 z-20 flex items-end justify-center bg-black/40 sm:items-center"
      onClick={props.onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="handled-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        {/* Only what's needed: which one, how many, when. The rules sit in short lines
            and an info tip (D58). */}
        <h2 id="handled-title" className="text-lg font-semibold text-navy-900">
          {props.name}
        </h2>

        {props.canOrder && !props.phoneOnly && (
          <div
            className="mt-4 grid grid-cols-2 rounded-lg bg-neutral-100 p-1"
            role="radiogroup"
          >
            <ToggleOption
              checked={kind === "ordered"}
              onClick={() => setKind("ordered")}
              label="Order placed"
            />
            <ToggleOption
              checked={kind === "know"}
              onClick={() => setKind("know")}
              label="Handled, no order"
            />
          </div>
        )}

        {kind === "know" && props.stuck && (
          <div className="mt-4">
            <p className="text-sm text-neutral-700">What was done?</p>
            <div className="mt-1 flex flex-wrap gap-2" role="radiogroup">
              {didOptions.map((o) => (
                <button
                  key={o}
                  type="button"
                  role="radio"
                  aria-checked={did === o}
                  // Tap again to clear: picking one is optional.
                  onClick={() => setDid(did === o ? null : o)}
                  className={`rounded-full px-3 py-1.5 text-sm transition-colors duration-300 ${
                    did === o
                      ? "bg-navy-800 text-white"
                      : "text-navy-800 ring-1 ring-neutral-300 hover:bg-navy-50"
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
        )}

        {kind === "know" && props.stuck && (
          <p className="mt-3 text-sm text-neutral-700">
            Moves to Done for {HANDLED_DAYS} days. Stock updates when BlueTide
            shows the sale or dump.
          </p>
        )}

        {kind === "know" && !props.stuck && (
          <p className="mt-3 text-sm text-neutral-700">
            {props.latePo &&
              `Use when ${props.vendorName} confirms ${props.latePo} is still coming. `}
            Moves to Done for {HANDLED_DAYS} days. Numbers stay the same
            {props.latePo ? "; the late order is still not counted." : "."}
          </p>
        )}

        {kind === "ordered" && props.phoneOrders.length > 0 && (
          <p className="mt-3 rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
            Already recorded:{" "}
            {props.phoneOrders
              .map(
                (p) =>
                  `${p.qty.toLocaleString("en-US")} ${props.unit} on ${day(p.ordered)}`,
              )
              .join(" and ")}
            . Save only if this is another order.
          </p>
        )}

        {kind === "ordered" && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {/* The label spans the number and the unit, so "Quantity ordered" stays on one
                line and both boxes line up with Order date (D157). */}
            <div className="text-sm">
              <span className="mb-1 block whitespace-nowrap text-neutral-700">
                Quantity ordered
              </span>
              <div className="flex gap-2">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Quantity ordered</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    placeholder="0"
                    value={qty}
                    onChange={(e) => {
                      setQty(e.target.value);
                      setError("");
                      setConfirmBig(false);
                    }}
                    className="w-full rounded-md px-3 py-2 text-base ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
                  />
                </label>
                {props.lbPerCase !== null ? (
                  <label className="flex flex-col">
                    <span className="sr-only">Unit</span>
                    <select
                      value={entryUnit}
                      onChange={(e) => {
                        setEntryUnit(e.target.value);
                        setError("");
                        setConfirmBig(false);
                      }}
                      className="select-box min-h-10 rounded-md border border-neutral-400 py-2 pl-3 text-base text-neutral-800 hover:border-navy-600 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600"
                    >
                      <option value={props.unit}>{props.unit}</option>
                      <option value={otherUnit}>{otherUnit}</option>
                    </select>
                  </label>
                ) : (
                  <span className="self-center text-base text-neutral-600">
                    {props.unit}
                  </span>
                )}
              </div>
            </div>
            <label className="text-sm">
              <span className="mb-1 block text-neutral-700">Order date</span>
              <input
                type="date"
                min={addDays(props.today, -MAX_PHONE_ORDER_AGE_DAYS)}
                max={props.today}
                value={orderDate}
                onChange={(e) => {
                  setOrderDate(e.target.value);
                  setError("");
                }}
                className="w-full rounded-md px-3 py-2 text-base ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
              />
            </label>
            {/* Two choices, like a price list: the least, and a few weeks more (D118, D150).
                The week-by-week sum is in Show the math. */}
            {props.suggested > 0 && (
              <div className="sm:col-span-2 -mt-1 text-sm text-neutral-700">
                <p className="font-medium text-neutral-800">
                  Total order size:
                </p>
                <p className="tabular-nums">
                  {props.suggested.toLocaleString("en-US")} {props.unit} →
                  covers through {day(props.lastsTo)}
                </p>
                {props.weeksAfter.length > 0 && (
                  <p className="tabular-nums">
                    {(
                      props.suggested +
                      props.weeksAfter.reduce((a, b) => a + b, 0)
                    ).toLocaleString("en-US")}{" "}
                    {props.unit} → covers through{" "}
                    {day(addDays(props.lastsTo, 7 * props.weeksAfter.length))} (
                    {props.weeksAfter.length} weeks longer)
                  </p>
                )}
              </div>
            )}
            {converted && entered > 0 && (
              <p className="sm:col-span-2 text-sm text-neutral-700">
                ={" "}
                <b className="text-navy-900">
                  {qtyNum.toLocaleString("en-US")} {props.unit}
                </b>{" "}
                ({entered.toLocaleString("en-US")} {entryUnit}{" "}
                {props.unit === "cases" ? "÷" : "×"} {props.lbPerCase} lb a
                case, rounded)
              </p>
            )}
            {arrival && (
              <p className="sm:col-span-2 flex items-center gap-1 text-base text-navy-900">
                Arrives around <b>{day(arrival)}</b>
                <span className="text-neutral-700">
                  (ordered + {props.leadWeeks} weeks)
                </span>
                <InfoTip text="Replaced by the matching PO once it appears in BlueTide." />
              </p>
            )}
          </div>
        )}

        {noteOpen ? (
          <label className="fade-in mt-4 block text-sm">
            <span className="sr-only">Note</span>
            <input
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                kind === "ordered"
                  ? `Called ${props.vendorName}, confirming by email`
                  : props.stuck
                    ? "Sold 60 of 100 at a discount, dumping the rest"
                    : "e.g. Bought 80 cases from another supplier"
              }
              className="w-full rounded-md px-3 py-2 text-base ring-1 ring-neutral-300 focus:outline-none focus:ring-2 focus:ring-navy-600"
            />
          </label>
        ) : (
          <button
            onClick={() => setNoteOpen(true)}
            className="mt-4 text-sm text-navy-600 hover:underline"
          >
            + Add a note
          </button>
        )}

        {confirmBig && bigWeeks !== null && (
          <p className="mt-2 rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
            That is about {bigWeeks} weeks of sales (
            {props.weekly.toLocaleString("en-US")} {props.unit} a week). Select
            &ldquo;Yes, save&rdquo; to confirm.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}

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
            {saving
              ? "Saving…"
              : confirmBig
                ? "Yes, save"
                : kind === "ordered"
                  ? "Save order"
                  : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

// One half of the two-way switch at the top of the form.
function ToggleOption(props: {
  checked: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={props.checked}
      onClick={props.onClick}
      className={`rounded-md px-3 py-2 text-sm font-medium transition-colors duration-300 ${
        props.checked
          ? "bg-white text-navy-900 shadow-sm ring-1 ring-navy-600"
          : "text-neutral-700 hover:text-navy-900"
      }`}
    >
      {props.label}
    </button>
  );
}
