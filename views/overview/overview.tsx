"use client";
// The Monday overview: Runs out soon (or Late orders), Stock to clear, and the side column
// with the run-out calendar and the find box.
import { byRunsOut, bySoonestLoss } from "@/views/shared/sort";
import { num } from "@/views/shared/format";
import type {
  AllItemRow,
  LatePoRow,
  LateRow,
  RunsOutRow,
  StuckRow,
} from "@/views/rows/types";
import { CardSwitch } from "./card-switch";
import { FindItem } from "./find-item";
import { RunOutCalendar } from "./run-out-calendar";
import { TodoSection, type TodoItem } from "./todo-section";
import {
  latePoItem,
  lateTodoItem,
  runsOutTodoItem,
  stuckTodoItem,
} from "./todo-items";
import type { TableView } from "@/views/monday-screen";

// Which list the first card shows: Runs out soon or Late orders (D147).
export type CardView = "runs" | "late";

// How many stuck items the overview card lists; the rest are one click away (D63).
const STUCK_ON_CARD = 10; // all of them today (7); a long list says "Showing 10 of N" (D93)

export function Overview(props: {
  today: string;
  runsOut: RunsOutRow[];
  lateOrder: LateRow[];
  latePos: LatePoRow[];
  stuck: StuckRow[];
  allItems: AllItemRow[];
  allFilter: string;
  setAllFilter: (v: string) => void;
  setView: (v: TableView) => void;
  // Kept by the Monday screen, so the card still shows Late orders after a trip to a table.
  cardView: CardView;
  setCardView: (v: CardView) => void;
}) {
  const { allFilter, setAllFilter, setView, cardView, setCardView } = props;
  // Numbers count what's still to do; handled rows show under Done (D34, D55).
  const todo = <T extends { handled: string | null }>(rows: T[]) =>
    rows.filter((r) => !r.handled);
  // Overview: soonest loss first, like Runs out soon; stock that already expired after (D77).
  const stuckTodo = [...todo(props.stuck)].sort(bySoonestLoss);
  const runsOutTodo = [...todo(props.runsOut)].sort(byRunsOut);
  const lateTodoRows = todo(props.lateOrder);
  // Every late PO, at-risk first (rows/monday-data.ts already sorts them), for the card's second view.
  const lateTodo = todo(props.latePos);
  // Late orders join the run-out list, so whatever runs out first is on top (D54, D55).
  const runOutSoon: (TodoItem & { runsOut: string | null })[] = [
    ...runsOutTodo.map((r) => ({ ...runsOutTodoItem(r), runsOut: r.runsOut })),
    ...lateTodoRows.map((r) => ({ ...lateTodoItem(r), runsOut: r.runsOut })),
  ].sort(byRunsOut);
  // Expired stock is stock to clear too, so it keeps its own rows and the count matches the
  // list (D126, undoes D124's one-line summary).
  const stuckShown = stuckTodo.slice(0, STUCK_ON_CARD);
  const stuckRest = stuckTodo.length - stuckShown.length;
  // What Dana already marked handled leaves the card; a line under the card says how many
  // and opens the table, where they sit under Done (D134, replaces the Done panel).
  const handledRunsOut =
    props.runsOut.filter((r) => r.handled).length +
    props.lateOrder.filter((r) => r.handled).length;
  const handledStuck = props.stuck.filter((r) => r.handled).length;
  const handledLate = props.latePos.filter((r) => r.handled).length;
  // Plain text, not a second link to the same table (D135).
  const handledNote = (n: number) => (
    <p className="w-full text-sm text-neutral-600">{n} marked handled</p>
  );

  return (
    <div key="overview" className="fade-in">
      {/* Laptop: the side column sits left, so the calendar is right next to Runs out soon;
                the two cards keep their width, so it stays one screen (D129, D132, after trying
                four columns in D131). Phone and smaller screens keep DOM order: the two lists
                Dana acts on first, then the tools. */}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[19rem_minmax(0,1fr)_minmax(0,1fr)]">
        <div className="xl:col-start-2 xl:row-start-1">
          {/* A switch on the card: Runs out soon is the default and never loses a risk
                    (the late-PO item stays first, with its tag); Late orders lists every late
                    PO for chasing the vendor (D147). */}
          <TodoSection
            title="Runs out soon"
            heading={
              <CardSwitch
                value={cardView}
                onChange={setCardView}
                options={[
                  {
                    value: "runs",
                    label: "Runs out soon",
                    count: runOutSoon.length,
                  },
                  {
                    value: "late",
                    label: "Late orders",
                    count: lateTodo.length,
                  },
                ]}
              />
            }
            viewKey={cardView}
            empty={
              cardView === "runs"
                ? "No items run out before a new order can arrive."
                : "No late orders."
            }
            items={cardView === "runs" ? runOutSoon : lateTodo.map(latePoItem)}
            reserve={
              cardView === "runs" ? lateTodo.map(latePoItem) : runOutSoon
            }
            footer={
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {cardView === "runs" ? (
                  <SeeAll onClick={() => setView("order")} label="View all →" />
                ) : (
                  <SeeAll onClick={() => setView("late")} label="View all →" />
                )}
                {cardView === "runs"
                  ? handledRunsOut > 0 && handledNote(handledRunsOut)
                  : handledLate > 0 && handledNote(handledLate)}
              </div>
            }
          />
        </div>
        <div className="xl:col-start-3 xl:row-start-1">
          <TodoSection
            title="Stock to clear"
            count={stuckTodo.length}
            empty="No stock to clear."
            items={stuckShown
              .filter((r) => r.dateLabel !== "expired")
              .map(stuckTodoItem)}
            // Expired stock is stock to clear too, so it stays on the card and in the
            // count, folded into one line that opens in place (D126).
            folded={(() => {
              const expired = stuckShown.filter(
                (r) => r.dateLabel === "expired",
              );
              return expired.length === 0
                ? undefined
                : {
                    // Only items whose stock all expired; SAL-POR8's 60 sit in its own row (D176).
                    label: `${expired.length} items fully expired · ${num(expired.reduce((s, r) => s + r.expired, 0))} cases to dump`,
                    items: expired.map((r) => ({
                      ...stuckTodoItem(r),
                      compact: true,
                      action: `Dump ${num(r.expired)} ${r.unit}`,
                    })),
                  };
            })()}
            footer={
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <SeeAll
                  onClick={() => setView("stuck")}
                  label={`${stuckRest > 0 ? `Showing ${stuckShown.length} of ${stuckTodo.length} · ` : ""}View all →`}
                />
                {handledStuck > 0 && handledNote(handledStuck)}
              </div>
            }
          />
        </div>
        <aside className="grid content-start gap-4 lg:col-span-2 lg:grid-cols-2 xl:col-span-1 xl:col-start-1 xl:row-start-1 xl:grid-cols-1">
          <RunOutCalendar
            today={props.today}
            items={runOutSoon
              .filter((t) => t.runsOut)
              .map((t) => ({
                code: t.code,
                name: t.name,
                date: t.runsOut!,
                late: !!t.late,
              }))}
          />

          <FindItem
            rows={props.allItems}
            filter={allFilter}
            setFilter={setAllFilter}
            onSeeAll={() => setView("all")}
          />
        </aside>
      </div>
    </div>
  );
}

function SeeAll({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    // A quiet link, not a button: it isn't the main thing to do on this screen (D57).
    <button
      onClick={onClick}
      className="text-left text-base text-navy-600 hover:underline"
    >
      {label}
    </button>
  );
}
