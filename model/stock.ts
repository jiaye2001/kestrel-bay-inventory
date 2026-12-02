// Stock on hand: which lots count as sellable, expired or not counted.
import { SELLABLE_LOCATIONS } from "./config";
import type { Item, Lot } from "./types";
import { toSellUnits } from "./units";

// ---------- Stock on hand (D9 ①–④, D17) ----------

export type StockLot = {
  location: string;
  lotNo: string | null;
  qty: number; // in selling units
  expiryDate: string | null;
  receivedDate?: string | null;
  value: number; // what we paid, in dollars
  note?: string; // e.g. "received as 132 lb" (the lb per case is shown next to the total)
};
export type Stock = {
  sellable: StockLot[]; // counted
  expired: StockLot[]; // in a sellable location but past expiry: can't be sold
  notCounted: { location: string; qty: number }[]; // QA hold, damaged
  flags: string[]; // data problems shown on the item page
};

// "Dec 1, 2023", for the data notes on the item page (always UTC, like views/shared/format.ts).
const usDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export function latestSnapshot(lots: Lot[]): string {
  return lots.reduce(
    (max, l) => (l.snapshotDate > max ? l.snapshotDate : max),
    "",
  );
}

export function stockFor(item: Item, lots: Lot[], today: string): Stock {
  const snapshot = latestSnapshot(lots);
  const stock: Stock = { sellable: [], expired: [], notCounted: [], flags: [] };
  for (const lot of lots) {
    if (lot.itemCode !== item.code || lot.snapshotDate !== snapshot) continue;
    if (lot.qty < 0) {
      stock.flags.push(
        `Lot ${lot.lotNo ?? "(no number)"} shows ${lot.qty} ${lot.uom} in BlueTide. Counted as 0.`,
      );
      continue;
    }
    if (lot.qty === 0) continue;
    const qty = toSellUnits(lot.qty, lot.uom, item);
    if (qty === null) {
      stock.flags.push(
        `Lot ${lot.lotNo} is in ${lot.uom} and pack size "${item.packSize}" can't be converted. Not counted.`,
      );
      continue;
    }
    if (!SELLABLE_LOCATIONS.includes(lot.location)) {
      stock.notCounted.push({ location: lot.location, qty });
      continue;
    }
    const entry: StockLot = {
      location: lot.location,
      lotNo: lot.lotNo,
      qty,
      expiryDate: lot.expiryDate,
      receivedDate: lot.receivedDate,
      value: lot.qty * (lot.unitCost ?? 0),
      note:
        lot.uom !== item.sellUom
          ? `received as ${lot.qty} ${lot.uom.toLowerCase()}` // the lb-per-case is shown next to the total
          : undefined,
    };
    if (lot.receivedDate && lot.expiryDate && lot.receivedDate > lot.expiryDate)
      stock.flags.push(
        `Lot ${lot.lotNo ?? "(no number)"} received ${usDate(lot.receivedDate)}, after its expiry date ${usDate(lot.expiryDate)} (per BlueTide).`,
      );
    if (lot.expiryDate && lot.expiryDate < today) stock.expired.push(entry);
    else stock.sellable.push(entry);
  }
  stock.sellable.sort((a, b) =>
    (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
  );
  return stock;
}
