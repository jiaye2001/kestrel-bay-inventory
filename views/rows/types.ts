// The row shapes each Monday list gets from views/rows/monday-data.ts. Types only, so
// browser code can import them without pulling in calculation code.

export type RunsOutRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  code: string;
  name: string;
  vendor: string;
  runsOut: string | null;
  earliestArrival: string;
  missedBefore: number; // sales we miss before any new order can land (D39)
  orderAtLeast: number; // least to order today so we don't run out once it lands (D39)
  unit: string;
  action: string; // the one sentence every screen shows for this item (D70)
  actionSub?: string;
  detail?: string;
  planUntil: string; // the last day the plan looks at: "No new order needed through Feb 21" (D109)
  gapEnds: string; // the day the gap closes: a new order or a PO already on the way lands (D103)
  showGap: boolean;
  coveredBy: { qty: number; lands: string } | null; // a PO on the way that closes the gap
};

export type LateRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  code: string;
  name: string;
  vendor: string;
  onHand: number;
  unit: string;
  runsOut: string | null;
  po: string;
  poQty: number;
  poDue: string | null; // BlueTide's date
  estimate: string; // order date + real lead time: what decides it's late
  missedBefore: number; // short if the late PO never comes (D108)
  earliestArrival: string; // a new order placed today lands (D109)
  orderAtLeast: number; // and what a new order would need to be then
  action: string; // the one sentence every screen shows (D70)
  actionSub?: string;
  detail?: string;
};

export type StuckRow = {
  handled: string | null; // green tag: what Dana told the app (D34)
  code: string;
  name: string;
  vendor: string;
  value: number;
  expiresUnsold: { qty: number; value: number }; // D36
  underSix: number;
  soonUnderSix: number;
  soonFrom: string | null; // the first day stock still unsold crosses the six-month line (D122)
  reason?: string; // "No sales since April": why it will expire, for items that stopped selling (D122)
  expired: number;
  unit: string;
  where: Place[]; // one entry per place, biggest first (D121, D123)
  atHarbor: boolean;
  harborQty: number; // stuck stock sitting at Harbor, paying storage (D69)
  old: boolean; // an old (ZZ / discontinued) item: listed last, under "Old items" (D98)
  note?: string;
  action: string; // "~577 cases (~$34,842) won't sell in time": tables and item page (D70)
  short: string; // the Monday list's shorter sentence (D76)
  dateOn: string; // the date on the tile: first batch that expires unsold, or that expired
  dateTo: string; // the last unsold lot's expiry, for the table's date range (D148)
  rangeFrom: string; // where the table's range starts: an expired lot's date if one already expired (D169)
  dateLabel: "loss from" | "expired" | "first expiry";
};

export type HandledRow = {
  code: string;
  name: string;
  said: string; // "Phone order: 600 cases, Nov 12" / "No order needed"
  until: string | null; // when "No order needed" ends; null for phone orders
  note: string;
};

// One row per frozen item, for search and the All items table (D43, D65).
export type AllItemRow = {
  code: string;
  name: string;
  category: string; // cleaned: "Shrimp", "Salmon"..., ZZ items are "Old items"
  vendor: string; // full label, still searchable
  region: string; // "Vietnam": short enough for one line in the table (D85)
  status: "order" | "late" | "stuck" | "ok" | "old" | "notSelling";
  onHand: number;
  expired: number; // expired cases still on the books, shown next to on hand
  unit: string;
  outlook: string; // "Runs out Dec 23" / "OK through Feb 21" / "~577 won't sell in time": as on the Monday screen (D70, D88)
  // What's coming, so Dana doesn't order twice (D85): the counted qty and when the next lands,
  // and what's late (not counted). Drawn as a number with a small line under it (D128).
  onOrder: { qty: number; next: string | null; late: number } | null;
  runsOut: string | null; // for "Needs action first" (D86)
  handled: string | null;
};

// Every PO that's past our estimate and still not here: the list Dana chases Bien Xanh
// with. itemRunsOut is set only when the item runs short without it (D107).
export type LatePoRow = {
  key: string;
  code: string;
  name: string;
  vendor: string;
  po: string;
  qty: number;
  unit: string;
  estimate: string; // order date + real lead time
  poDue: string | null; // BlueTide's date
  itemRunsOut: string | null;
  weeksOfStock: number | null; // why "Not at risk": stock on hand in weeks of sales (D176)
  handled: string | null;
};

export type MondayData = {
  runsOut: RunsOutRow[];
  lateOrder: LateRow[];
  latePos: LatePoRow[];
  stuck: StuckRow[];
  handled: HandledRow[];
  allItems: AllItemRow[];
};

// "1,050 at Harbor" / "300 at New Bedford", biggest first. Harbor bills by the pallet per
// month, so it gets a chip; how long each lot has sat there is on the item page (D98, D124).
export type Place = {
  qty: number;
  place: string; // "Harbor", "New Bedford"
  harbor: boolean; // paid storage: drawn as the same chip as the Monday screen (D123)
};
