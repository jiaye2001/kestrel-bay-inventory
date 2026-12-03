// The item page's "On order" section: each PO or phone order, counted or late.
import type { ItemResult } from "@/model/calc";
import { dayYear, num } from "@/views/shared/format";
import InfoTip from "@/views/shared/info-tip";
import { WAS_DUE_TIP } from "@/views/shared/tips";
import { Card, Tag } from "./parts";
import { sum } from "./wording";

export function WhatsComing({ r }: { r: ItemResult }) {
  const counted = sum(r.incoming.filter((i) => !i.late).map((i) => i.qty));
  const late = sum(r.incoming.filter((i) => i.late).map((i) => i.qty));
  return (
    <Card
      title="On order"
      total={
        counted > 0
          ? `${num(counted)} ${r.unit} counted`
          : r.incoming.length
            ? "Nothing counted"
            : "Nothing on order"
      }
      sub={late > 0 ? `+${num(late)} late, not counted` : undefined}
      empty={r.incoming.length === 0}
    >
      <div className="space-y-3">
        {r.incoming.map((p) => (
          <div key={p.ref + p.ordered} className="text-sm">
            <p className="font-medium">
              {p.ref} · {num(p.qty)} {r.unit}
              {p.late && <Tag tone="amber">Late, arrival unknown</Tag>}
              {p.source === "phone" && (
                <Tag tone="gray">Entered in the app</Tag>
              )}
            </p>
            <ul className="mt-1 space-y-0.5 text-neutral-700">
              <li>Ordered {dayYear(p.ordered)}</li>
              {/* Part of the PO already came in: say so, so 400 isn't read as the whole order (D197). */}
              {p.received !== undefined && p.orderedQty !== undefined && (
                <li>
                  {num(p.received)} of {num(p.orderedQty)} {r.unit} received;{" "}
                  {num(p.qty)} still to come
                </li>
              )}
              {/* The same name as the Late orders table (D194, D197). */}
              <li>
                App estimate: {dayYear(p.estimate)} (ordered + {r.leadWeeks}{" "}
                weeks)
              </li>
              {/* "Counted from" was always the estimate again, so it read as a second date (D117). */}
              {p.late && (
                <li className="text-amber-800">Not counted: arrival unknown</li>
              )}
              {p.blueTideDue && (
                <li className="inline-flex items-center gap-1">
                  BlueTide date: {dayYear(p.blueTideDue)}
                  <InfoTip text={WAS_DUE_TIP} alignRight />
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
      {r.flags
        .filter((f) => f.includes("listed twice"))
        .map((f) => (
          <p key={f} className="mt-2 text-sm text-neutral-700">
            {f}
          </p>
        ))}
    </Card>
  );
}
