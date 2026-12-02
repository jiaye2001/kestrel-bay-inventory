"use client";
// Dana's Home: the overview first (views/overview/), and the four full tables
// (views/tables/) one click away, each at its own address (/?view=stuck).
import { useEffect, useState } from "react";
import { day, longDay } from "@/views/shared/format";
import { Logo } from "@/views/shared/logo";
import type {
  AllItemRow,
  HandledRow,
  LatePoRow,
  LateRow,
  RunsOutRow,
  StuckRow,
} from "@/views/rows/types";
import { type CardView, Overview } from "@/views/overview/overview";
import { AllItemsTable } from "@/views/tables/all-items-table";
import { makeInfo } from "@/views/tables/column-tips";
import { LateTable } from "@/views/tables/late-table";
import { RunsOutTable } from "@/views/tables/runs-out-table";
import { StuckTable } from "@/views/tables/stuck-table";

// The full tables, one click away from the overview.
export type TableView = "order" | "late" | "stuck" | "all";

type View = "overview" | TableView;
const VIEWS: View[] = ["overview", "order", "late", "stuck", "all"];

export default function HomeScreen(props: {
  today: string;
  stockDate: string;
  runsOut: RunsOutRow[];
  lateOrder: LateRow[];
  latePos: LatePoRow[];
  stuck: StuckRow[];
  handled: HandledRow[];
  allItems: AllItemRow[];
  sixMonthLine: string; // ISO date, worked out on the server
}) {
  const INFO = makeInfo(props.sixMonthLine);
  // D44: one screen first, details on demand. Each view has its own address (/?view=stuck),
  // so the browser's Back button returns to the overview (D70).
  const [view, setViewState] = useState<View>("overview");
  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get("view");
      setViewState(v && VIEWS.includes(v as View) ? (v as View) : "overview");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    window.history.pushState(null, "", v === "overview" ? "/" : `/?view=${v}`);
    window.scrollTo(0, 0);
  };
  const [allFilter, setAllFilter] = useState("");
  const [allCategory, setAllCategory] = useState<string | null>(null);
  const [cardView, setCardView] = useState<CardView>("runs");

  const titles: Record<TableView, { label: string }> = {
    order: { label: "Runs out soon" },
    late: { label: "Late orders" },
    stuck: { label: "Stock to clear" },
    all: { label: "All items" },
  };

  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4 sm:px-6">
          <h1 className="text-xl font-semibold">
            <button
              onClick={() => setView("overview")}
              className="flex items-center gap-3 text-left"
            >
              <Logo />
            </button>
          </h1>
          <p className="text-sm leading-snug text-navy-100 sm:text-right">
            <span className="block font-medium text-white">
              {longDay(props.today)}
            </span>
            Stock as of {day(props.stockDate)} night · Frozen only
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 sm:px-6 pb-3 pt-6">
        {view === "overview" ? (
          <Overview
            today={props.today}
            runsOut={props.runsOut}
            lateOrder={props.lateOrder}
            latePos={props.latePos}
            stuck={props.stuck}
            allItems={props.allItems}
            allFilter={allFilter}
            setAllFilter={setAllFilter}
            setView={setView}
            cardView={cardView}
            setCardView={setCardView}
          />
        ) : (
          <section
            key={view}
            className="fade-in rounded-xl border border-neutral-200 bg-white p-5 shadow-sm"
          >
            {/* A breadcrumb: where you are and the way back, on the title line (D87). */}
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
              <h2
                aria-label={`Home, ${titles[view].label}`}
                className="flex flex-wrap items-baseline gap-x-2 text-xl"
              >
                <button
                  onClick={() => setView("overview")}
                  className="py-2 text-navy-600 underline-offset-4 hover:underline sm:py-0"
                >
                  {/* "Home", not "Home", which read as a day-only page (D187). */}
                  Home
                </button>
                <span aria-hidden="true" className="text-neutral-400">
                  ›
                </span>
                <span aria-current="page" className="font-semibold">
                  {titles[view].label}
                </span>
              </h2>
            </div>
            {view === "order" && (
              <RunsOutTable
                rows={props.runsOut}
                INFO={INFO}
                late={props.lateOrder}
              />
            )}
            {view === "late" && <LateTable rows={props.latePos} INFO={INFO} />}
            {view === "stuck" && <StuckTable rows={props.stuck} INFO={INFO} />}
            {view === "all" && (
              <AllItemsTable
                rows={props.allItems}
                filter={allFilter}
                setFilter={setAllFilter}
                category={allCategory}
                setCategory={setAllCategory}
              />
            )}
          </section>
        )}
      </main>
    </div>
  );
}
