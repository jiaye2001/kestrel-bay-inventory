"use client";
// The Runs out soon / Late orders switch in the overview card header.

// Two buttons in a card header; the picked one looks raised (D147).
export function CardSwitch<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count: number }[];
}) {
  return (
    <div
      role="group"
      aria-label="Show"
      className="inline-flex rounded-lg bg-neutral-100 p-1"
    >
      {props.options.map((o) => {
        const on = o.value === props.value;
        return (
          <button
            key={o.value}
            onClick={() => props.onChange(o.value)}
            aria-pressed={on}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-base transition-colors ${on ? "bg-white font-semibold text-navy-900 shadow-sm" : "text-neutral-700 hover:text-navy-900"}`}
          >
            {o.label}
            <span
              className={`rounded-full px-2 text-sm tabular-nums ${on ? "bg-navy-50 text-navy-800 ring-1 ring-navy-100" : "text-neutral-600"}`}
            >
              {o.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
