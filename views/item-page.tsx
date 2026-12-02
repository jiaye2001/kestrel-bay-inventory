// View: the item page ("click in and see why"). It only draws what the controller
// (app/item/[code]/page.tsx) already calculated: what we have, what we sell, what's
// coming, and the math behind the Monday screen. Each section lives in views/item/.
import Link from "next/link";
import type { ItemResult } from "@/model/calc";
import { TODAY } from "@/model/config";
import { longDay } from "@/views/shared/format";
import { Logo } from "@/views/shared/logo";
import HandledNotes from "@/views/item/handled-notes";
import { LotChart } from "@/views/item/lot-chart";
import { WhatWeHave } from "@/views/item/on-hand";
import { WhatsComing } from "@/views/item/on-order";
import { WhatWeSell } from "@/views/item/sales";
import { WeekByWeek } from "@/views/item/show-the-math";
import { Step } from "@/views/item/step";
import { StockChart } from "@/views/item/stock-chart";
import { storyFor } from "@/views/item/story";
import { type Contact, ItemSummary } from "@/views/item/summary";

export default function ItemPage({
  r,
  contact,
}: {
  r: ItemResult;
  contact: Contact;
}) {
  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          {/* The same header as the Monday screen; the logo goes home (D89). */}
          <Link
            href="/"
            className="flex items-center gap-3 text-xl font-semibold text-white"
          >
            <Logo />
          </Link>
          <span className="text-sm font-medium text-white">
            {longDay(TODAY)}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 pb-6 pt-6">
        <Detail r={r} contact={contact} />
      </main>
    </div>
  );
}

function Detail({ r, contact }: { r: ItemResult; contact: Contact }) {
  const story = storyFor(r);

  // Conclusion first, then the evidence, then the details folded away (D52).
  return (
    <>
      {/* A breadcrumb like the table pages. Every item lives under All items, wherever
          you came from, so it never changes (D89). The item name right below is the last step (D90). */}
      <nav aria-label="Breadcrumb" className="mb-3 text-base">
        <ol className="flex flex-wrap items-baseline gap-x-2">
          <li>
            <Link
              href="/"
              className="inline-block py-2 text-navy-600 hover:underline sm:py-0"
            >
              Monday screen
            </Link>
          </li>
          <li aria-hidden="true" className="text-neutral-400">
            ›
          </li>
          <li>
            <Link
              href="/?view=all"
              className="inline-block py-2 text-navy-600 hover:underline sm:py-0"
            >
              All items
            </Link>
          </li>
        </ol>
      </nav>
      <ItemSummary r={r} contact={contact} story={story} />

      <HandledNotes r={r} />

      {(story.steps.length > 0 || story.chart) && (
        <section className="mt-5 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          {story.steps.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {story.steps.map((st, i) => (
                <Step key={i} {...st} />
              ))}
            </div>
          )}
          {story.chart === "weeks" && (
            <StockChart r={r} first={story.steps.length === 0} />
          )}
          {story.chart === "lots" && <LotChart r={r} />}
        </section>
      )}

      <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <WhatWeHave r={r} />
        <WhatWeSell r={r} />
        <WhatsComing r={r} />
        {r.lostWeeks.length > 0 && <WeekByWeek r={r} />}
      </div>
    </>
  );
}
