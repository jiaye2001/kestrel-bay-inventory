// Building blocks of the item page: the folded section row (Card), its small table and tags.
import { Expander } from "@/views/shared/slide-open";

export function Tag({
  tone,
  children,
}: {
  tone: "gray" | "dark" | "light" | "amber";
  children: React.ReactNode;
}) {
  const style = {
    gray: "bg-neutral-100 text-neutral-700 ring-neutral-300",
    dark: "bg-orange-50 text-orange-800 ring-orange-300",
    light: "bg-amber-50 text-orange-600 ring-orange-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
  }[tone];
  return (
    <span
      className={`ml-2 inline-block rounded px-1.5 py-0.5 text-sm font-normal ring-1 ${style}`}
    >
      {children}
    </span>
  );
}

// One folded detail row: the summary always shows, the evidence opens on a click (D52).
export function Card({
  title,
  total,
  sub,
  empty,
  children,
}: {
  title: string;
  total: string;
  sub?: string;
  empty?: boolean; // nothing to open: a plain row, so "Nothing on order" isn't said twice (D110)
  children: React.ReactNode;
}) {
  if (empty)
    return (
      <div className="flex items-baseline justify-between gap-3 border-b border-neutral-200 px-5 py-3 last:border-0">
        <span className="font-semibold text-navy-800">
          {/* An invisible chevron keeps the title lined up with the rows that open. */}
          <span aria-hidden="true" className="invisible mr-2 inline-block">
            ›
          </span>
          {title}
        </span>
        <span className="text-right text-neutral-700">{total}</span>
      </div>
    );
  // Slides open like every other part of the app (D146).
  return (
    <Expander
      title={title}
      summary={
        <>
          {total}
          {sub && <span className="block text-sm text-neutral-600">{sub}</span>}
        </>
      }
    >
      {/* Capped width: rows and tables stay readable on a wide screen (D113). The opened
          content sits on light gray, so each section's start and end show (D170). */}
      <div className="border-t border-neutral-200 bg-neutral-50 px-5 py-4">
        <div className="max-w-3xl">{children}</div>
      </div>
    </Expander>
  );
}

export function MiniTable({
  head,
  rows,
}: {
  head: React.ReactNode[];
  rows: React.ReactNode[][];
}) {
  return (
    <table className="w-full text-base">
      <thead>
        <tr className="border-b border-neutral-300 text-left text-base text-neutral-800">
          {head.map((h, i) => (
            // Room between columns and under the header line, so a lot's date doesn't sit
            // on the line or against Qty (D185).
            <th key={i} className="py-1 pr-6 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-neutral-100 last:border-0">
            {row.map((c, j) => (
              <td key={j} className="py-2 pr-6 align-top">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
