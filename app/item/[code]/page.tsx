// Item page: "click in and see why". What we have, what we sell, what's coming,
// and the math behind the Monday screen. DRAFT: reads draft-item.ts.
import Link from "next/link";
import { draftItems, type ItemDetail } from "./draft-item";
import HandledForm from "./handled-form";

const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const day = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const dayYear = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const STATUS = {
  order: { label: "Order now", style: "bg-red-50 text-red-800 ring-red-200" },
  late: { label: "Depends on a late shipment", style: "bg-amber-50 text-amber-800 ring-amber-200" },
  stuck: { label: "Stuck with", style: "bg-orange-50 text-orange-800 ring-orange-200" },
  ok: { label: "OK", style: "bg-green-50 text-green-800 ring-green-200" },
};

export default async function ItemPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const item = draftItems[decodeURIComponent(code)];

  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-7xl items-baseline justify-between gap-4 px-4 py-4">
          <Link href="/" className="text-sm text-navy-100 hover:underline">
            ← Monday screen
          </Link>
          <span className="text-sm text-navy-100">Monday, November 16, 2026</span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-4">
        {item ? <Detail item={item} /> : <NotYet code={decodeURIComponent(code)} />}
      </main>
    </div>
  );
}

function NotYet({ code }: { code: string }) {
  return (
    <p className="rounded-lg bg-white p-4 text-sm text-neutral-600 ring-1 ring-neutral-200">
      Draft: only SHR-2125 has a detail page so far. {code} will work once the calculations are connected.
    </p>
  );
}

function Detail({ item }: { item: ItemDetail }) {
  const onHand = item.lots.reduce((s, l) => s + l.qty, 0);
  const lateQty = item.incoming.filter((p) => p.late).reduce((s, p) => s + p.qty, 0);
  const onTimeQty = item.incoming.filter((p) => !p.late).reduce((s, p) => s + p.qty, 0);
  const cover = item.leadWeeks + item.extraWeeks;
  const status = STATUS[item.status];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {item.code} <span className="font-normal text-neutral-600">· {item.name}</span>
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
            <span className={`rounded-md px-2 py-0.5 ring-1 ${status.style}`}>{status.label}</span>
            {item.vendor} · lead time {item.leadWeeks} weeks + {item.extraWeeks} weeks extra
          </p>
        </div>
        <HandledForm
          code={item.code}
          unit={item.unit}
          leadWeeks={item.leadWeeks}
          vendor={item.vendor}
          today="2026-11-16"
        />
      </div>

      {/* The answer in one sentence, then the math. */}
      <section className="mt-4 rounded-lg bg-white p-4 ring-1 ring-neutral-200">
        <p className="text-base">
          {lateQty > 0 ? `Without the late ${item.incoming.find((p) => p.late)?.po}, it` : "It"} runs out around{" "}
          <b>{day(item.runsOut)}</b>. A new order placed today arrives around <b>{day(item.earliestArrival)}</b>. To
          last until then plus {item.extraWeeks} weeks extra, we&apos;re short{" "}
          <b>
            {num(item.shortBy)} {item.unit}
          </b>
          .
        </p>
        <p className="mt-2 rounded-md bg-navy-50 px-3 py-2 font-mono text-sm text-navy-900">
          {num(item.weekly)} a week × {cover} weeks − {num(onHand)} on hand − {num(onTimeQty)} on the way ={" "}
          {num(item.shortBy)} {item.unit} short
        </p>
        {lateQty > 0 && (
          <p className="mt-2 text-sm text-amber-800">
            The late order ({num(lateQty)} {item.unit}) isn&apos;t counted above, because its arrival date is unknown.
            If it arrives, it covers the gap.
          </p>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="What we have" total={`${num(onHand)} ${item.unit}`}>
          <MiniTable
            head={["Where", "Qty", "Expires"]}
            rows={item.lots.map((l) => [
              <span key="w">
                {l.location}
                <span className="block text-xs text-neutral-500">Lot {l.lot}</span>
              </span>,
              num(l.qty),
              dayYear(l.expires),
            ])}
          />
          <p className="mt-2 text-xs text-neutral-500">
            {item.notCounted.length === 0
              ? "Nothing on hold or damaged for this item."
              : item.notCounted.map((n) => `${n.reason}: ${num(n.qty)} (not counted)`).join(" · ")}
          </p>
        </Card>

        <Card title="What we sell" total={`${num(item.weekly)} a week`}>
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between">
              <span>Last 8 weeks</span>
              <span>{num(item.last8Avg)} a week</span>
            </li>
            <li className="flex justify-between font-medium">
              <span>Same weeks last year</span>
              <span>{num(item.lastYearAvg)} a week ✓</span>
            </li>
          </ul>
          <p className="mt-1 text-xs text-neutral-500">
            Uses the higher one, so a slow October doesn&apos;t hide the holidays. Last year: {item.lastYearNote}.
          </p>
          <h3 className="mt-3 text-sm font-medium">Booked, not shipped yet</h3>
          <MiniTable
            head={["Week of", "Booked", "Planned for"]}
            rows={item.weeks
              .filter((w) => w.booked > 0)
              .map((w) => [day(w.start), num(w.booked), num(Math.max(w.booked, w.demand))])}
          />
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-xs text-navy-600">
              Show {item.booked.length} orders
            </summary>
            <MiniTable
              head={["Ships", "Customer", "Qty"]}
              rows={item.booked.map((b) => [day(b.ship), b.customer, num(b.qty)])}
            />
          </details>
          <p className="mt-1 text-xs text-neutral-500">
            Each week plans for the bigger of booked orders and usual sales, so nothing is counted twice.
          </p>
        </Card>

        <Card title="What's coming" total={`${num(lateQty + onTimeQty)} ${item.unit}`}>
          {item.incoming.map((p) => (
            <div key={p.po} className="text-sm">
              <p className="font-medium">
                {p.po} · {num(p.qty)} {item.unit}
                {p.late && (
                  <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800 ring-1 ring-amber-200">
                    Late, arrival unknown
                  </span>
                )}
              </p>
              <ul className="mt-1 space-y-0.5 text-neutral-600">
                <li>Ordered {dayYear(p.ordered)}</li>
                <li>
                  Our estimate: {dayYear(p.ourEstimate)} (ordered + {item.leadWeeks} weeks)
                </li>
                <li>BlueTide date: {dayYear(p.blueTideDue)}</li>
              </ul>
            </div>
          ))}
          {item.incoming.length === 0 && <p className="text-sm text-neutral-500">Nothing on order.</p>}
        </Card>
      </div>

      <details className="mt-4 rounded-lg bg-white p-4 ring-1 ring-neutral-200">
        <summary className="cursor-pointer text-sm font-medium text-navy-800">
          Week by week (next {cover} weeks)
        </summary>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
              <th className="py-1">Week of</th>
              <th>Usual sales</th>
              <th>Booked</th>
              <th>Arriving</th>
              <th>Stock at end of week</th>
            </tr>
          </thead>
          <tbody>
            {item.weeks.map((w) => (
              <tr key={w.start} className="border-b border-neutral-100">
                <td className="py-1">{day(w.start)}</td>
                <td>{num(w.demand)}</td>
                <td>{w.booked ? num(w.booked) : "—"}</td>
                <td>{w.arriving ? num(w.arriving) : "—"}</td>
                <td className={w.endStock < 0 ? "font-medium text-red-700" : ""}>{num(w.endStock)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-neutral-500">
          Each week uses the bigger of usual sales and booked orders. Negative means we&apos;d be short.
        </p>
      </details>
    </>
  );
}

function Card({ title, total, children }: { title: string; total: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg bg-white p-4 ring-1 ring-neutral-200">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-semibold text-navy-800">{title}</h2>
        <span className="font-semibold">{total}</span>
      </div>
      {children}
    </section>
  );
}

function MiniTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
          {head.map((h) => (
            <th key={h} className="py-1 font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-neutral-100 last:border-0">
            {r.map((c, j) => (
              <td key={j} className="py-1 pr-2 align-top">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
