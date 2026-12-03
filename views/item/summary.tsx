// The top of the item page: status, name and code, the headline, fact tiles, the vendor
// line, and the "I've handled this" form next to them.
import { type ItemResult, addDays, parsePackSize } from "@/model/calc";
import { HARBOR, TODAY } from "@/model/config";
import { weeks } from "@/views/shared/format";
import { itemName } from "@/views/shared/item-name";
import { STATUS_TAG } from "@/views/shared/status";
import { biggestLatePo } from "@/views/rows/wording";
import ContactLinks from "./contact-links";
import HandledForm from "./handled-form";
import type { Story } from "./story";

// Same tags as the All items list, so an item never says "OK" on one page and
// "Not selling" on the other (D116). Only OK differs: green here, quiet in the list.
const STATUS = {
  ...STATUS_TAG,
  ok: { label: "OK", style: "bg-green-50 text-green-800 ring-green-200" },
};

export type Contact = { phone: string | null; email: string | null } | null;

export function ItemSummary({
  r,
  contact,
  story,
}: {
  r: ItemResult;
  contact: Contact;
  story: Story;
}) {
  const status =
    STATUS[
      r.status === "ok" && r.dead
        ? "old"
        : r.status === "ok" && r.demand.stopped
          ? "notSelling"
          : r.status
    ];
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 max-w-3xl">
        <p className="flex flex-wrap items-center gap-2 text-base text-neutral-700">
          <span
            className={`rounded-md px-2 py-0.5 text-sm ring-1 ${status.style}`}
          >
            {status.label}
          </span>
          <span className="font-medium text-navy-900">
            {itemName(r.item.description)}
          </span>
          <span className="text-sm text-neutral-700">{r.item.code}</span>
        </p>
        <h1 className="mt-2 text-2xl font-semibold leading-snug text-navy-900">
          {story.headline}
        </h1>
        {/* The vendor line sits right under the headline on every item page (D196). */}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-700">
          <span>
            {r.vendorLabel}
            {/* The lead time is in a tile on OK pages, so it isn't said twice (D143). */}
            {r.leadWeeks !== null &&
              !story.facts &&
              ` · takes ${weeks(r.leadWeeks)}`}
          </span>
          {contact && (
            <ContactLinks phone={contact.phone} email={contact.email} />
          )}
        </p>
        {story.facts && (
          <div className="mt-3 grid max-w-4xl gap-2 sm:grid-cols-3">
            {story.facts.map((f) => (
              <div
                key={f.label + f.value}
                className={`rounded-lg px-4 py-2.5 ${f.late ? "bg-yellow-50 ring-1 ring-yellow-300" : "bg-white ring-1 ring-neutral-200"}`}
              >
                <p
                  className={`text-sm ${f.late ? "text-yellow-900" : "text-neutral-700"}`}
                >
                  {f.label}
                </p>
                <p
                  className={`text-lg font-semibold ${f.late ? "text-yellow-900" : "text-navy-900"}`}
                >
                  {f.value}
                </p>
                {f.sub && (
                  <p
                    className={`text-sm ${f.late ? "text-yellow-900" : "text-neutral-700"}`}
                  >
                    {f.sub}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <HandledForm
        code={r.item.code}
        name={itemName(r.item.description)}
        unit={r.unit}
        lbPerCase={parsePackSize(r.item.packSize)}
        leadWeeks={r.leadWeeks ?? 0}
        vendorName={r.vendorName}
        today={TODAY}
        weekly={r.demand.weekly}
        suggested={r.plan?.orderAtLeast ?? 0}
        lastsTo={addDays(TODAY, 7 * r.lostWeeks.length - 1)}
        phoneOrders={r.incoming
          .filter((i) => i.source === "phone")
          .map((i) => ({ qty: i.qty, ordered: i.ordered }))}
        // Stock to clear: the job is to sell it off, so there is nothing to order (D58).
        canOrder={!r.dead && r.leadWeeks !== null && r.status !== "stuck"}
        stuck={r.status === "stuck"}
        phoneOnly={r.status === "ok"}
        atHarbor={[...r.stock.sellable, ...r.stock.expired].some(
          (l) => l.location === HARBOR,
        )}
        latePo={r.status === "late" ? (biggestLatePo(r)?.ref ?? null) : null}
        alreadyHandled={r.handled}
      />
    </div>
  );
}
