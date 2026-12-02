// Small pieces every Monday table uses: the intro row, a dropdown, the item link and
// code cells, and grouping rows under titles.
import Link from "next/link";
import { type FromTable, itemHref } from "@/views/shared/item-href";

export function TableIntro({
  text,
  children,
}: {
  text?: string; // left out where the title already says it (D98)
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      {text ? <p className="text-base text-neutral-700">{text}</p> : <span />}
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

// A small labeled dropdown, e.g. "Sort: Most $".
export function SelectBox<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-neutral-700">{props.label}</span>
      <select
        value={props.value}
        onChange={(e) => props.onChange(e.target.value as T)}
        className="select-box min-h-10 rounded-md border border-neutral-400 py-1.5 pl-3 text-base text-navy-900 transition-colors hover:border-navy-600 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600"
      >
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ItemLink({
  code,
  name,
  handled,
  showCode = true,
  from,
}: {
  code: string;
  name: string;
  from: FromTable; // which table the row is in, for the item page's breadcrumb (D188)
  handled?: string | null;
  showCode?: boolean; // All items has its own Code column (D124)
}) {
  return (
    <span>
      {/* Name first, code small: the same as the to-do lists (D57). */}
      <Link
        href={itemHref(code, from)}
        className="text-navy-800 hover:underline"
      >
        {name}
      </Link>
      {showCode && (
        <span className="ml-2 whitespace-nowrap text-sm text-neutral-700">
          {code}
        </span>
      )}
      {/* Green = something Dana told the app (same green as the item page). */}
      {handled && (
        <span className="mt-0.5 block text-sm text-green-800">{handled}</span>
      )}
    </span>
  );
}

// Splits rows into named groups, keeping the incoming order inside each group.
export function groupRows<T>(
  rows: T[],
  key: (r: T) => string | null,
): [string | null, T[]][] {
  const groups = new Map<string | null, T[]>();
  for (const r of rows) {
    const k = key(r);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return [...groups.entries()];
}

// The item code cell that starts every table row, like BlueTide and Excel (D124, D130).
export function CodeCell({ code }: { code: string }) {
  return (
    <span className="whitespace-nowrap pr-4 text-neutral-700">{code}</span>
  );
}
