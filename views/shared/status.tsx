// Status words and colors shared by the Monday screen and the item page, so an item never
// says "OK" on one page and "Not selling" on the other (D116).
import type { AllItemRow } from "@/views/rows/types";

export type Status = AllItemRow["status"];

// Status words and colors, the same as the Monday screen (red, yellow, orange); OK stays quiet.
export const STATUS_TAG: Record<Status, { label: string; style: string }> = {
  order: {
    label: "Runs out soon",
    style: "bg-red-50 text-red-800 ring-red-200",
  },
  late: {
    label: "Late order",
    style: "bg-yellow-50 text-yellow-900 ring-yellow-300",
  },
  stuck: {
    label: "Stock to clear",
    style: "bg-orange-50 text-orange-800 ring-orange-200",
  },
  // OK stays quiet: color only where something needs attention (D57).
  ok: { label: "OK", style: "text-neutral-600 ring-transparent" },
  notSelling: {
    label: "Not selling",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
  old: {
    label: "Old item",
    style: "bg-neutral-100 text-neutral-700 ring-neutral-300",
  },
};

// The status chip in the find box results and the All items table.
export function StatusTag({ status }: { status: Status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-sm ring-1 ${STATUS_TAG[status].style}`}
    >
      {STATUS_TAG[status].label}
    </span>
  );
}

// The yellow "late order" chip next to an item name: only a late PO covers it.
export function LateOrderTag() {
  return (
    <span className="ml-2 whitespace-nowrap rounded bg-yellow-50 px-1.5 py-0.5 text-sm text-yellow-900 ring-1 ring-yellow-300">
      late order
    </span>
  );
}
