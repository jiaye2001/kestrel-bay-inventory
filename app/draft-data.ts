// DRAFT ONLY: hand-typed numbers for designing the Monday screen.
// These come from the planning analysis. Rows with sample: true are made up.
// This file is replaced by the output of lib/calc.ts once it exists.

export type OrderNowRow = {
  code: string;
  name: string;
  vendor: string;
  runsOut: string; // ISO date
  earliestArrival: string; // ISO date, if ordered today
  shortBy: number;
  unit: string;
  extraWeeks: number;
  sample?: boolean;
};

export type LateRow = {
  code: string;
  name: string;
  vendor: string;
  onHand: number;
  unit: string;
  runsOut: string;
  po: string;
  poQty: number;
  poDue: string;
};

// One row per item. Each lot falls into one of three problems (or none).
export type StuckRow = {
  code: string;
  name: string;
  vendor: string;
  value: number; // cost value in dollars of the stuck lots
  underSix: number; // qty already under 6 months left
  soonUnderSix: number; // qty that will be under 6 months before it sells
  expired: number; // qty past expiry
  unit: string;
  firstExpiry: string; // ISO date of the earliest stuck lot
  where: string;
  atHarbor: boolean;
  note?: string;
};

export const asOf = {
  today: "2026-11-16",
  stockDate: "2026-11-15",
};

export const orderNow: OrderNowRow[] = [
  {
    code: "SAMPLE-1",
    name: "Example item",
    vendor: "Bien Xanh (Vietnam)",
    runsOut: "2026-12-20",
    earliestArrival: "2027-02-08",
    shortBy: 420,
    unit: "cases",
    extraWeeks: 2,
    sample: true,
  },
  {
    code: "SAMPLE-2",
    name: "Example item",
    vendor: "Maritime Northern Pack (Canada)",
    runsOut: "2026-11-25",
    earliestArrival: "2026-11-30",
    shortBy: 60,
    unit: "cases",
    extraWeeks: 1,
    sample: true,
  },
];

export const lateShipment: LateRow[] = [
  {
    code: "SHR-2125",
    name: "White shrimp 21/25 P&D tail-on",
    vendor: "Bien Xanh (Vietnam)",
    onHand: 90,
    unit: "cases",
    runsOut: "2026-12-01",
    po: "PO-260394",
    poQty: 800,
    poDue: "2026-10-05",
  },
];

export const stuck: StuckRow[] = [
  {
    code: "SAL-POR6",
    name: "Atlantic salmon portion 6 oz",
    vendor: "Austral Frío (Chile)",
    value: 81233,
    underSix: 1350,
    soonUnderSix: 0,
    expired: 0,
    unit: "cases",
    firstExpiry: "2027-02-10",
    where: "Harbor 1,050 · New Bedford 300",
    atHarbor: true,
  },
  {
    code: "SAL-POR8",
    name: "Atlantic salmon portion 8 oz",
    vendor: "Austral Frío (Chile)",
    value: 47838,
    underSix: 380,
    soonUnderSix: 320,
    expired: 60,
    unit: "cases",
    firstExpiry: "2026-10-20",
    where: "Harbor 440 · New Bedford 320",
    atHarbor: true,
  },
  {
    code: "TIL-FIL",
    name: "Tilapia fillet 5-7 oz",
    vendor: "OCN (old vendor)",
    value: 3737,
    underSix: 140,
    soonUnderSix: 0,
    expired: 0,
    unit: "cases",
    firstExpiry: "2027-03-11",
    where: "Harbor 140",
    atHarbor: true,
    note: "No sales since April",
  },
  {
    code: "ZZ items",
    name: "Old-system items (4 codes)",
    vendor: "None",
    value: 2161,
    underSix: 0,
    soonUnderSix: 0,
    expired: 59,
    unit: "cases",
    firstExpiry: "2023-11-01",
    where: "Harbor 59",
    atHarbor: true,
  },
  {
    code: "SHR-6170",
    name: "White shrimp 61/70 PUD",
    vendor: "Bien Xanh (Vietnam)",
    value: 1720,
    underSix: 0,
    soonUnderSix: 60,
    expired: 0,
    unit: "cases",
    firstExpiry: "2027-08-17",
    where: "Harbor 60",
    atHarbor: true,
    note: "No sales since March",
  },
  {
    code: "SHR-4150",
    name: "White shrimp 41/50 PUD",
    vendor: "Bien Xanh (Vietnam)",
    value: 629,
    underSix: 0,
    soonUnderSix: 0,
    expired: 18,
    unit: "cases",
    firstExpiry: "2026-08-30",
    where: "Providence 18",
    atHarbor: false,
  },
];
