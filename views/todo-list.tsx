// The Monday overview as a to-do list (D55): a tile on the left (run-out date, or money that
// will expire), the item, and one thing to do. The why is one click away, on the item page.
// Words that would repeat on every row ("runs out", "Discount or dump") sit once in the
// column captions instead (D57).
import Link from "next/link";

export type TodoItem = {
  code: string;
  name: string;
  tile: string; // "Nov 26" / "$37.7k"
  tone: "red" | "orange";
  action: string; // what to do, or (Stuck with) why
  sub?: string; // a second, smaller part
  late?: boolean;
};

const TILE = {
  red: "bg-red-50 text-red-900",
  orange: "bg-orange-50 text-orange-900",
};

const GRID = "grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3";

export function TodoRow({ t }: { t: TodoItem }) {
  return (
    <li>
      <Link
        href={`/item/${encodeURIComponent(t.code)}`}
        className={`${GRID} -mx-2 items-center rounded-md px-2 py-2.5 transition-colors hover:bg-navy-50`}
      >
        <span
          className={`rounded-lg py-2 text-center text-lg font-semibold tabular-nums ${TILE[t.tone]}`}
        >
          {t.tile}
        </span>
        <span className="min-w-0">
          <span className="block text-sm text-neutral-600">
            {t.name}
            {t.late && (
              <span className="ml-2 whitespace-nowrap rounded bg-yellow-50 px-1.5 py-0.5 text-xs text-yellow-900 ring-1 ring-yellow-300">
                late order
              </span>
            )}
          </span>
          <span className="block text-lg font-semibold text-navy-900">
            {t.action}
            {t.sub && (
              <span className="font-normal text-neutral-600"> · {t.sub}</span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}

export function TodoSection(props: {
  title: string;
  dot: string;
  right: string;
  columns: [string, string]; // captions over the tile and the action
  empty: string;
  items: TodoItem[];
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-lg bg-white px-4 py-3 ring-1 ring-neutral-200">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <span className={`h-3 w-3 rounded-full ${props.dot}`} />
          {props.title}
        </h2>
        <span className="text-base text-neutral-600">{props.right}</span>
      </div>
      {props.items.length === 0 ? (
        <p className="py-2 text-base text-neutral-600">{props.empty}</p>
      ) : (
        <>
          <p
            className={`${GRID} mt-2 text-xs font-medium uppercase tracking-wide text-neutral-500`}
          >
            <span className="text-center">{props.columns[0]}</span>
            <span>{props.columns[1]}</span>
          </p>
          <ul className="divide-y divide-neutral-100">
            {props.items.map((t) => (
              <TodoRow key={t.code} t={t} />
            ))}
          </ul>
        </>
      )}
      {props.footer && (
        <div className="border-t border-neutral-100 pt-2">{props.footer}</div>
      )}
    </section>
  );
}

// What Dana already told the app: greyed and crossed out, like a checked-off to-do (D55).
export function DoneSection({
  items,
}: {
  items: { code: string; name: string; said: string; note: string }[];
}) {
  return (
    <section className="rounded-lg bg-white px-4 py-3 ring-1 ring-neutral-200">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-neutral-600">✓ Done</h2>
        {items.length === 0 && (
          <span className="text-base text-neutral-500">Nothing yet</span>
        )}
      </div>
      {items.length > 0 && (
        <ul className="divide-y divide-neutral-100">
          {items.map((d) => (
            <li key={d.code + d.said}>
              <Link
                href={`/item/${encodeURIComponent(d.code)}`}
                className="-mx-2 block rounded-md px-2 py-2 transition-colors hover:bg-navy-50"
              >
                <span className="text-neutral-500 line-through">{d.name}</span>
                <span className="block text-sm text-green-800">
                  {d.said}
                  {d.note && (
                    <span className="text-neutral-600">
                      {" "}
                      · &ldquo;{d.note}&rdquo;
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
