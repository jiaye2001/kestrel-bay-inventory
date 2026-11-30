// DRAFT ONLY: hand-computed numbers for SHR-2125, used to design the item page.
// Replaced by lib/calc.ts output later.

export type Lot = { location: string; lot: string; qty: number; expires: string; costPerCase: number };
export type Booked = { ship: string; customer: string; qty: number };
export type IncomingPo = {
  po: string;
  qty: number;
  ordered: string;
  blueTideDue: string;
  ourEstimate: string;
  late: boolean;
};
export type Week = { start: string; demand: number; booked: number; arriving: number; endStock: number };

export type ItemDetail = {
  code: string;
  name: string;
  vendor: string;
  unit: string;
  status: "order" | "late" | "stuck" | "ok";
  leadWeeks: number;
  extraWeeks: number;
  lots: Lot[];
  notCounted: { reason: string; qty: number }[];
  last8Avg: number;
  lastYearAvg: number;
  lastYearNote: string;
  weekly: number; // the higher of the two, rounded to whole units (D30)
  booked: Booked[];
  incoming: IncomingPo[];
  runsOut: string;
  earliestArrival: string;
  shortBy: number;
  weeks: Week[];
};

const weeks: Week[] = [];
let stock = 90;
for (let i = 0; i < 14; i++) {
  const d = new Date(Date.UTC(2026, 10, 16 + i * 7)).toISOString().slice(0, 10);
  const booked = [34, 33, 24][i] ?? 0;
  stock = stock - Math.max(46, booked);
  weeks.push({ start: d, demand: 46, booked, arriving: 0, endStock: stock });
}

export const draftItems: Record<string, ItemDetail> = {
  "SHR-2125": {
    code: "SHR-2125",
    name: "White shrimp 21/25 P&D tail-on",
    vendor: "Bien Xanh (Vietnam)",
    unit: "cases",
    status: "late",
    leadWeeks: 12,
    extraWeeks: 2,
    lots: [
      { location: "New Bedford", lot: "L260713-02", qty: 65, expires: "2028-04-11", costPerCase: 95.72 },
      { location: "Providence", lot: "L260713-03", qty: 25, expires: "2028-03-23", costPerCase: 98.32 },
    ],
    notCounted: [],
    last8Avg: 39.1,
    lastYearAvg: 45.9,
    lastYearNote: "Nov 16, 2025 to Feb 21, 2026 (14 weeks)",
    weekly: 46,
    booked: [
      { ship: "2026-11-16", customer: "Seabright Markets", qty: 17 },
      { ship: "2026-11-19", customer: "Kettle Kitchen", qty: 1 },
      { ship: "2026-11-21", customer: "Brine Grill", qty: 10 },
      { ship: "2026-11-21", customer: "Ropewalk Kitchen", qty: 6 },
      { ship: "2026-11-23", customer: "Pier 9 Table", qty: 5 },
      { ship: "2026-11-26", customer: "Pier 9 Table", qty: 6 },
      { ship: "2026-11-26", customer: "Pilgrim Family Grocers", qty: 15 },
      { ship: "2026-11-26", customer: "Salt Bistro", qty: 7 },
      { ship: "2026-12-03", customer: "Bayside Co-op", qty: 24 },
    ],
    incoming: [
      {
        po: "PO-260394",
        qty: 800,
        ordered: "2026-08-10",
        blueTideDue: "2026-10-05",
        ourEstimate: "2026-11-02",
        late: true,
      },
    ],
    runsOut: "2026-11-29",
    earliestArrival: "2027-02-08",
    shortBy: 554,
    weeks,
  },
};
