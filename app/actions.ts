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
import { isDead } from "@/model/calc";
import { TODAY } from "@/model/config";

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
  const dead = isDead({
    code: input.itemCode,
    status: found.status,
  } as Parameters<typeof isDead>[0]);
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
    if (!input.orderDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.orderDate))
      return { ok: false, error: "Enter the day you ordered." };
    if (input.orderDate > TODAY)
      return { ok: false, error: "The order date can't be after today." };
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
  await deleteHandled(Number(id));
  refresh();
}

export async function notThisOne(id: number, po: string) {
  await rejectMatch(Number(id), String(po));
  refresh();
}
