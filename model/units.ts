// Items and units: frozen / dead items, pack sizes and converting to the selling unit.
import { ACTIVE_STATUSES, DEAD_CODE_PREFIX } from "./config";
import type { Item } from "./types";

// ---------- Items and units (D9) ----------

export const isFrozen = (item: Item) => item.storage === "FROZEN";
export const isDead = (item: Pick<Item, "code" | "status">) =>
  item.code.startsWith(DEAD_CODE_PREFIX) ||
  !ACTIVE_STATUSES.includes(item.status);

// Free-text pack size -> pounds per case (D9 ⑤). null when it can't be read
// ("per lb", "catch wt", blank). Examples: "6x2.2lb" = 13.2, "10/2#" = 20, "5kg" = 11.02.
export function parsePackSize(text: string | null): number | null {
  if (!text) return null;
  const s = text.toLowerCase().replace(/\s+/g, "");
  const m = s.match(/^(?:(\d+(?:\.\d+)?)[x/])?(\d+(?:\.\d+)?)(lb|#|kg)/);
  if (!m) return null;
  const count = m[1] ? Number(m[1]) : 1;
  const size = Number(m[2]) * (m[3] === "kg" ? 2.20462 : 1);
  return Math.round(count * size * 100) / 100;
}

// A quantity in the item's own selling unit, or null if we can't convert.
export function toSellUnits(
  qty: number,
  uom: string,
  item: Item,
): number | null {
  if (!item.sellUom || uom === item.sellUom) return qty;
  const lbPerCase = parsePackSize(item.packSize);
  if (lbPerCase === null) return null;
  if (uom === "LB" && item.sellUom === "CS") return qty / lbPerCase;
  if (uom === "CS" && item.sellUom === "LB") return qty * lbPerCase;
  return null;
}

export const unitName = (item: Item) =>
  item.sellUom === "LB" ? "lb" : "cases";
