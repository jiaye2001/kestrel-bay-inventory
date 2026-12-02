"use server";
// Server Actions: the only way the app changes data. Each one checks its input
// on the server too, because anyone can call these directly (no login in v1, D18).
import { refresh } from "next/cache";
import {
  deleteHandled,
  insertHandled,
  itemStatus,
  rejectMatch,
} from "@/model/db";
import { addDays, isDead } from "@/model/calc";
import { MAX_PHONE_ORDER_AGE_DAYS, TODAY } from "@/model/config";

// A real calendar day in YYYY-MM-DD: "2026-02-30" fails, because Date would turn it
// into March 2 (D116).
function isRealDate(s: string | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export type SaveResult = { ok: true } | { ok: false; error: string };

export async function saveHandled(input: {
  itemCode: string;
  kind: "ordered" | "know";
  qty?: number;
  orderDate?: string;
  note?: string;
}): Promise<SaveResult> {
  const found = await itemStatus(input.itemCode);
  if (!found) return { ok: false, error: "Unknown item." };
  const dead = isDead({ code: input.itemCode, status: found.status });
  if (dead && input.kind === "ordered")
    return {
      ok: false,
      error: 'This item can\'t be ordered. Use "No order needed".',
    };
  const note = (input.note ?? "").trim().slice(0, 300);

  if (input.kind === "ordered") {
    const qty = Number(input.qty);
    if (!Number.isInteger(qty) || qty <= 0)
      return {
        ok: false,
        error: "Enter how many you ordered, as a whole number.",
      };
    if (!isRealDate(input.orderDate))
      return { ok: false, error: "Enter the day you ordered." };
    if (input.orderDate > TODAY)
      return { ok: false, error: "The order date can't be after today." };
    if (input.orderDate < addDays(TODAY, -MAX_PHONE_ORDER_AGE_DAYS))
      return {
        ok: false,
        error: `Enter an order from the last ${MAX_PHONE_ORDER_AGE_DAYS} days. Older ones should already be in BlueTide.`,
      };
    await insertHandled({
      itemCode: input.itemCode,
      kind: "ordered",
      qty,
      orderDate: input.orderDate,
      note,
      handledOn: TODAY,
    });
  } else if (input.kind === "know") {
    await insertHandled({
      itemCode: input.itemCode,
      kind: "know",
      qty: null,
      orderDate: null,
      note,
      handledOn: TODAY,
    });
  } else {
    return { ok: false, error: "Pick one of the two options." };
  }
  refresh(); // redraw with the new numbers
  return { ok: true };
}

export async function removeHandled(id: number) {
  if (!Number.isInteger(Number(id))) return;
  await deleteHandled(Number(id));
  refresh();
}

export async function notThisOne(id: number, po: string) {
  if (!Number.isInteger(Number(id)) || !/^PO-\d+$/.test(String(po))) return;
  await rejectMatch(Number(id), String(po));
  refresh();
}
