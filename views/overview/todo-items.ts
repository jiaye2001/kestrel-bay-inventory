// Turns Monday rows into the overview's to-do rows (date tile, item, one thing to do).
import { TODAY } from "@/model/config";
import { day, num } from "@/views/shared/format";
import { notAtRisk } from "@/views/shared/wording";
import type {
  LatePoRow,
  LateRow,
  RunsOutRow,
  StuckRow,
} from "@/views/rows/types";
import type { TodoItem } from "./todo-section";

// One row on the to-do list for each kind of item (D55). The words come from views/rows/,
// the same ones the tables and the item page use (D70).
export function runsOutTodoItem(r: RunsOutRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    ...dateTile(r.runsOut),
    tone: "red", // everything on this list needs action today (D55)
    action: r.action,
    sub: r.actionSub,
  };
}

export function lateTodoItem(r: LateRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    ...dateTile(r.runsOut),
    tone: "red", // everything on this list needs action today (D55)
    action: r.action,
    // "or buy about 538 from another supplier" is in the table and on the item page (D126).
    // The vendor's first question is "which PO?", so it's on the row, not behind a hover (D104).
    detail: `${r.po} · ${num(r.poQty)} ${r.unit}`,
    late: true,
  };
}

// A late PO on the card's Late orders view: BlueTide's date in the tile (red when the item
// runs out without it), the PO, and the risk in plain words (D147).
export function latePoItem(r: LatePoRow): TodoItem {
  return {
    code: r.code,
    name: r.name,
    // The tile is the date BlueTide gave, not a run-out day, so it stays gray: on this card
    // red only means "runs out", in the line below (D152).
    tileTop: "was due",
    ...dateTile(r.poDue),
    tone: "gray",
    action: `${r.po} · ${num(r.qty)} ${r.unit}`,
    detail: r.itemRunsOut
      ? `Runs out ${day(r.itemRunsOut)} without it`
      : notAtRisk(r),
    detailTone: r.itemRunsOut ? "red" : undefined,
  };
}

// "Thu / Nov 26 / 2026": the year matters once dates cross into next year (Feb 10, 2027) (D64).
function dateTile(iso: string | null) {
  if (!iso) return { tile: "—" };
  const d = new Date(iso + "T00:00:00Z");
  return {
    // No weekday: the calendar shows it, and both cards' tiles now match (D129).
    tile: day(iso),
    // The year only when it isn't this year, so 2027 stands out (D76).
    tileBottom:
      d.getUTCFullYear() === Number(TODAY.slice(0, 4))
        ? undefined
        : String(d.getUTCFullYear()),
  };
}

// Stock to clear uses a date tile too, like Runs out soon: when the first batch that won't sell
// expires (or expired). The money is in the sentence, next to the cases (D70).
export function stuckTodoItem(r: StuckRow): TodoItem {
  const d = dateTile(r.dateOn);
  return {
    code: r.code,
    name: r.name,
    // Just the date (D79): the sentence says "won't sell" or "already expired";
    // gray marks stock that already expired, as a hint, not the only clue.
    tile: d.tile,
    tileBottom: d.tileBottom,
    tone: r.dateLabel === "expired" ? "gray" : "orange",
    harbor: r.harborQty > 0 ? `${num(r.harborQty)} at Harbor` : undefined,
    action: r.short,
  };
}
