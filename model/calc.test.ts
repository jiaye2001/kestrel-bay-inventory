// Tests for the rules in calc.ts, using small made-up data with answers we can
// check by hand. Run: npm test
import { describe, expect, it } from "vitest";
import {
  addMonths,
  afterPlanFor,
  bookedOrders,
  calcItem,
  expiresUnsold,
  orderPlan,
  incomingFor,
  isRealSale,
  parsePackSize,
  projectWeeks,
  runOutDate,
  shortBy,
  stockFor,
  stuckLots,
  toSellUnits,
  weeklyDemand,
  type Data,
  type Item,
  type Lot,
  type Po,
  type Sale,
} from "./calc";

const TODAY = "2026-11-16";

const shrimp: Item = {
  code: "SHR-2125",
  description: "WHITE SHRIMP 21/25",
  storage: "FROZEN",
  packSize: "10x2lb",
  sellUom: "CS",
  vendorCode: "BXE", // Vietnam: 12 weeks + 2 extra = 14 weeks
  status: "Active",
};
const lot = (o: Partial<Lot>): Lot => ({
  snapshotDate: "2026-11-15",
  itemCode: shrimp.code,
  location: "NB",
  lotNo: "L1",
  qty: 10,
  uom: "CS",
  expiryDate: "2028-01-01",
  unitCost: 100,
  ...o,
});
const sale = (o: Partial<Sale>): Sale => ({
  orderDate: "2026-11-01",
  shipDate: "2026-11-02",
  customerCode: "R1",
  customerName: "Salt Bistro",
  itemCode: shrimp.code,
  qty: 10,
  unitPrice: 5,
  status: "INVOICED",
  ...o,
});
const po = (o: Partial<Po>): Po => ({
  poNo: "PO-1",
  itemCode: shrimp.code,
  orderDate: "2026-11-01",
  expectedDate: "2026-12-27",
  qtyOrdered: 100,
  qtyReceived: 0,
  uom: "CS",
  status: "Open",
  ...o,
});
const customers = [
  { code: "R1", type: "RESTAURANT" },
  { code: "TRANSFER-PVD", type: "INTERNAL" },
  { code: "CRUISE1", type: "CRUISE" },
];

describe("pack size and units (D9 ⑤)", () => {
  it("reads the free-text pack sizes from BlueTide", () => {
    expect(parsePackSize("6x2.2lb")).toBe(13.2);
    expect(parsePackSize("10/2#")).toBe(20);
    expect(parsePackSize("5 x 2 lb")).toBe(10);
    expect(parsePackSize("10 lb cs")).toBe(10);
    expect(parsePackSize("16.5 lb block")).toBe(16.5);
    expect(parsePackSize("5kg")).toBe(11.02);
    expect(parsePackSize("catch wt")).toBeNull();
    expect(parsePackSize("per lb")).toBeNull();
  });

  it("converts a lot received in pounds into cases", () => {
    const calamari = { ...shrimp, packSize: "6x2.2lb" };
    expect(toSellUnits(132, "LB", calamari)).toBe(10);
    expect(
      toSellUnits(5, "LB", { ...shrimp, packSize: "catch wt" }),
    ).toBeNull();
  });
});

describe("stock on hand (D9 ①–④)", () => {
  it("counts only sellable, unexpired stock from the latest night", () => {
    const stock = stockFor(
      shrimp,
      [
        lot({ qty: 65 }),
        lot({ location: "HCS", qty: 25 }),
        lot({ location: "QA-HOLD", qty: 80 }), // not sellable, shown separately
        lot({ location: "DAMAGED", qty: 5 }),
        lot({ qty: -6, lotNo: "ADJ-1" }), // counted as 0, flagged
        lot({ qty: 18, expiryDate: "2026-08-30" }), // expired
        lot({ snapshotDate: "2026-11-14", qty: 999 }), // older night: ignored
      ],
      TODAY,
    );
    expect(stock.sellable.reduce((t, l) => t + l.qty, 0)).toBe(90);
    expect(stock.notCounted).toEqual([
      { location: "QA-HOLD", qty: 80 },
      { location: "DAMAGED", qty: 5 },
    ]);
    expect(stock.expired.map((l) => l.qty)).toEqual([18]);
    expect(stock.flags[0]).toContain("Counted as 0");
  });
});

describe("demand (D10, D15, D30)", () => {
  const types = new Map(customers.map((c) => [c.code, c.type]));

  it("leaves out returns, samples, transfers and the cruise order", () => {
    expect(isRealSale(sale({}), types)).toBe(true);
    expect(isRealSale(sale({ qty: -3 }), types)).toBe(false);
    expect(isRealSale(sale({ unitPrice: 0 }), types)).toBe(false);
    expect(isRealSale(sale({ customerCode: "TRANSFER-PVD" }), types)).toBe(
      false,
    );
    expect(isRealSale(sale({ customerCode: "CRUISE1" }), types)).toBe(false);
    expect(isRealSale(sale({ status: "OPEN" }), types)).toBe(false);
  });

  it("uses the higher of the last 8 weeks and the same weeks last year, rounded", () => {
    const sales = [
      sale({ shipDate: "2026-10-01", qty: 80 }), // last 8 weeks: 80 / 8 = 10 a week
      sale({ shipDate: "2025-11-18", qty: 30 }), // last year, week 1
      sale({ shipDate: "2025-11-26", qty: 31 }), // last year, week 2; other weeks are 0 and skipped
    ];
    const d = weeklyDemand(shrimp, sales, customers, 14, TODAY);
    expect(d.recentAvg).toBe(10);
    expect(d.lastYearAvg).toBe(30.5);
    expect(d.weekly).toBe(31); // 30.5 rounds to a whole case (D30)
    expect(d.stopped).toBe(false);
  });

  it("calls an item stopped when nothing sold in the last 8 weeks", () => {
    const d = weeklyDemand(
      shrimp,
      [sale({ shipDate: "2026-03-05" })],
      customers,
      14,
      TODAY,
    );
    expect(d.stopped).toBe(true);
    expect(d.weekly).toBe(0);
    expect(d.lastSale).toBe("2026-03-05");
  });
});

describe("week by week (D11, D17, D32, D39)", () => {
  const stock90 = [
    {
      location: "NB",
      lotNo: "L1",
      qty: 90,
      expiryDate: "2028-01-01",
      value: 9000,
    },
  ];

  it("SHR-2125: 46 a week × 14 weeks − 90 on hand − 0 on the way = 554 short", () => {
    const weeks = projectWeeks(stock90, [], 46, [], 14, TODAY);
    expect(shortBy(weeks)).toBe(554);
    expect(runOutDate(weeks)).toBe("2026-11-29"); // 90 cases last 1.96 weeks
  });

  it("splits SHR-2125 into what a new order can't fix and the least to order (D39)", () => {
    const lost = projectWeeks(stock90, [], 46, [], 14, TODAY, true);
    const plan = orderPlan(lost, 12); // a new order lands in week 12
    expect(plan.missedBefore).toBe(462); // 12 weeks × 46 − 90: gone before it can land
    expect(plan.orderAtLeast).toBe(92); // 2 extra weeks × 46 once it lands
    expect(plan.leftAtArrival).toBe(0);
  });

  it("uses last year's week-by-week sales so holiday weeks keep their peak (D38)", () => {
    const sales = [
      sale({ shipDate: "2026-10-01", qty: 80 }), // recent: 10 a week
      sale({ shipDate: "2025-11-18", qty: 30 }), // last year week 1
      sale({ shipDate: "2025-11-26", qty: 90 }), // last year week 2: a holiday spike
    ];
    const d = weeklyDemand(shrimp, sales, customers, 3, TODAY);
    // Week 3 had no sales last year (a stockout), so it uses last year's average (60).
    expect(d.byWeek).toEqual([30, 90, 60]);
  });

  it("plans for booked orders when they're bigger than usual sales, without counting twice", () => {
    const booked = [{ shipDate: "2026-12-15", customer: "Pier 9", qty: 120 }];
    const weeks = projectWeeks(stock90, [], 10, booked, 6, TODAY);
    expect(weeks.map((w) => w.planned)).toEqual([10, 10, 10, 10, 120, 10]);
  });

  it("is short if stock runs out before a PO lands, even if it recovers later", () => {
    // 100 on hand, 50 a week: out in week 2. 500 arrives in week 5.
    const weeks = projectWeeks(
      [
        {
          location: "NB",
          lotNo: "L1",
          qty: 100,
          expiryDate: "2028-01-01",
          value: 0,
        },
      ],
      [{ qty: 500, date: "2026-12-14" }],
      50,
      [],
      8,
      TODAY,
    );
    expect(weeks.at(-1)!.endStock).toBeGreaterThan(0);
    expect(shortBy(weeks)).toBe(100); // 4 weeks × 50 − 100 before the PO arrives
  });

  it("drops a lot on its expiry date (D17 C)", () => {
    const weeks = projectWeeks(
      [
        {
          location: "NB",
          lotNo: "OLD",
          qty: 100,
          expiryDate: "2026-11-30",
          value: 0,
        },
      ],
      [],
      10,
      [],
      4,
      TODAY,
    );
    expect(weeks[1].endStock).toBe(80); // 2 weeks × 10 sold
    expect(weeks[2].expiring).toBe(80); // the week of Nov 30: dropped before selling
    expect(weeks[2].endStock).toBe(-10);
  });
});

describe("what's coming (D9 ⑥, D12, D16)", () => {
  it("counts remaining qty, flags late POs, and counts a duplicated line once", () => {
    const { incoming, flags } = incomingFor(
      shrimp,
      [
        po({
          poNo: "PO-A",
          orderDate: "2026-08-10",
          qtyOrdered: 1000,
          qtyReceived: 600,
        }),
        po({
          poNo: "PO-B",
          orderDate: "2026-11-02",
          qtyOrdered: 500,
        }),
        po({
          poNo: "PO-B",
          orderDate: "2026-11-02",
          qtyOrdered: 500,
        }), // same line listed twice
        po({ poNo: "PO-C", status: "Received" }),
      ],
      [],
      12,
      TODAY,
    );
    expect(incoming.map((i) => [i.ref, i.qty, i.estimate, i.late])).toEqual([
      ["PO-A", 400, "2026-11-02", true], // ordered + 12 weeks is already past: late
      ["PO-B", 500, "2027-01-25", false],
    ]);
    expect(flags).toEqual(["PO-B is listed twice in BlueTide. Counted once."]);
  });

  it("drops a phone order once a BlueTide PO shows up within 10 days, unless Dana said 'not this one'", () => {
    const phone = {
      id: 1,
      itemCode: shrimp.code,
      kind: "ordered" as const,
      qty: 600,
      orderDate: "2026-11-12",
      note: "",
      handledOn: TODAY,
      rejectedPos: [] as string[],
    };
    const later = po({ poNo: "PO-NEW", orderDate: "2026-11-15" });

    const matched = incomingFor(shrimp, [later], [phone], 12, TODAY);
    expect(matched.matches).toEqual([
      { handledId: 1, po: "PO-NEW", poOrdered: "2026-11-15" },
    ]);
    expect(matched.incoming.map((i) => i.ref)).toEqual(["PO-NEW"]);

    const rejected = incomingFor(
      shrimp,
      [later],
      [{ ...phone, rejectedPos: ["PO-NEW"] }],
      12,
      TODAY,
    );
    expect(rejected.matches).toEqual([]);
    expect(rejected.incoming.map((i) => [i.ref, i.estimate])).toEqual([
      ["PO-NEW", "2027-02-07"],
      ["Phone order", "2027-02-04"],
    ]);
  });
});

describe("stuck with (D17)", () => {
  it("splits lots into under 6 months, soon under 6 months, and expired", () => {
    // Like SAL-POR8: 380 under the line, 320 that crosses it in ~2 weeks behind them, 60 expired.
    const stock = stockFor(
      { ...shrimp, code: "SAL-POR8" },
      [
        lot({ itemCode: "SAL-POR8", qty: 380, expiryDate: "2027-03-14" }),
        lot({ itemCode: "SAL-POR8", qty: 320, expiryDate: "2027-05-30" }),
        lot({ itemCode: "SAL-POR8", qty: 60, expiryDate: "2026-10-20" }),
      ],
      TODAY,
    );
    const stuck = stuckLots(stock, 22, TODAY);
    expect(stuck.underSix.map((l) => l.qty)).toEqual([380]);
    expect(stuck.soonUnderSix.map((l) => l.unsold)).toEqual([320]); // 380 older cases sell first
    expect(stuck.expired.map((l) => l.qty)).toEqual([60]);
  });
});

describe("expires before it sells (D36)", () => {
  it("SAL-POR6: 36 weeks of stock, but lots expire Feb to Apr", () => {
    const stock = stockFor(
      { ...shrimp, code: "SAL-POR6" },
      [
        lot({
          itemCode: "SAL-POR6",
          qty: 300,
          expiryDate: "2027-02-10",
          unitCost: 59.43,
        }),
        lot({
          itemCode: "SAL-POR6",
          qty: 600,
          expiryDate: "2027-02-24",
          unitCost: 60.35,
        }),
        lot({
          itemCode: "SAL-POR6",
          qty: 450,
          expiryDate: "2027-04-02",
          unitCost: 60.43,
        }),
      ],
      TODAY,
    );
    const lost = expiresUnsold(stock, 37, TODAY);
    // Feb 10 lot sells out in time; the Feb 24 and Apr 2 lots don't.
    expect(lost.lots.map((l) => l.unsold)).toEqual([371, 254]);
    expect(lost.qty).toBe(625);
  });

  it("everything expires unsold when an item stopped selling", () => {
    const stock = stockFor(
      shrimp,
      [lot({ qty: 60, expiryDate: "2027-08-17" })],
      TODAY,
    );
    expect(expiresUnsold(stock, 0, TODAY).qty).toBe(60);
  });

  it("reads a week-by-week forecast, so a busy week sells more (D73)", () => {
    // 100 cases expiring in 1 week. Next week sells 10, the week after 70.
    const stock = stockFor(
      shrimp,
      [lot({ qty: 100, expiryDate: "2026-11-23" })],
      TODAY,
    );
    expect(expiresUnsold(stock, [10, 70], TODAY).qty).toBe(90); // only the first week counts
    expect(expiresUnsold(stock, 40, TODAY).qty).toBe(60); // a flat average would say 60
  });
});

describe("putting it together", () => {
  const data = (o: Partial<Data>): Data => ({
    items: [shrimp],
    lots: [lot({ qty: 90 })],
    pos: [],
    sales: Array.from({ length: 8 }, (_, w) =>
      sale({
        shipDate: `2026-${w < 2 ? "09" : "10"}-${String(22 + (w % 2)).padStart(2, "0")}`,
        qty: 0,
      }),
    ),
    customers,
    handled: [],
    ...o,
  });
  const weeklySales = (qty: number) =>
    Array.from({ length: 8 }, (_, w) =>
      sale({
        shipDate: new Date(Date.UTC(2026, 8, 22 + 7 * w))
          .toISOString()
          .slice(0, 10),
        qty,
      }),
    );

  it("puts an item covered only by a late PO in 'Late order' (D16)", () => {
    const r = calcItem(
      shrimp,
      data({
        sales: weeklySales(46),
        pos: [po({ orderDate: "2026-08-10", qtyOrdered: 800 })],
      }),
      TODAY,
    );
    expect(r.shortBy).toBe(554);
    expect(r.status).toBe("late");
  });

  it("puts it in 'Runs out soon' when even the late PO isn't enough", () => {
    const r = calcItem(
      shrimp,
      data({
        sales: weeklySales(46),
        pos: [po({ orderDate: "2026-08-10", qtyOrdered: 100 })],
      }),
      TODAY,
    );
    expect(r.status).toBe("order");
  });

  it("marks an item handled for 7 days after 'No order needed', without changing its numbers (D34)", () => {
    const know = {
      id: 2,
      itemCode: shrimp.code,
      kind: "know" as const,
      qty: null,
      orderDate: null,
      note: "",
      handledOn: "2026-11-12",
      rejectedPos: [],
    };
    const marked = calcItem(
      shrimp,
      data({ sales: weeklySales(46), handled: [know] }),
      TODAY,
    );
    expect(marked.handled).toBe(true);
    expect(marked.status).toBe("order"); // same status; the screen shows it under Done
    expect(marked.shortBy).toBe(554);
    const expired = calcItem(
      shrimp,
      data({
        sales: weeklySales(46),
        handled: [{ ...know, handledOn: "2026-11-09" }],
      }),
      TODAY,
    );
    expect(expired.handled).toBe(false);
  });

  it("never suggests ordering an item that stopped selling", () => {
    expect(
      calcItem(
        shrimp,
        data({ sales: [sale({ shipDate: "2026-03-05" })] }),
        TODAY,
      ).status,
    ).not.toBe("order");
  });

  it("looks past the usual window to the last booked order (D72)", () => {
    // Canada: 2 + 1 = 3 weeks. 100 on hand, 10 a week: OK for 3 weeks...
    const crab = { ...shrimp, code: "CRAB-1", vendorCode: "MNP" };
    const recent = weeklySales(10).map((s) => ({ ...s, itemCode: crab.code }));
    const quiet = calcItem(
      crab,
      data({
        items: [crab],
        lots: [lot({ itemCode: crab.code, qty: 100 })],
        sales: recent,
      }),
      TODAY,
    );
    expect(quiet.status).not.toBe("order");
    expect(quiet.lostWeeks).toHaveLength(3);
    // ...but 150 cases booked for Dec 8, in week 4, can't be filled.
    const booked = sale({
      itemCode: crab.code,
      status: "OPEN",
      shipDate: "2026-12-08",
      qty: 150,
    });
    const r = calcItem(
      crab,
      data({
        items: [crab],
        lots: [lot({ itemCode: crab.code, qty: 100 })],
        sales: [...recent, booked],
      }),
      TODAY,
    );
    expect(r.lostWeeks).toHaveLength(4);
    expect(r.coverWeeks).toBe(3); // what we need on hand doesn't change
    expect(r.status).toBe("order");
  });

  it("lists booked orders but not transfers", () => {
    const sales = [
      sale({ status: "OPEN", shipDate: "2026-11-20" }),
      sale({ status: "OPEN", customerCode: "TRANSFER-PVD" }),
    ];
    expect(bookedOrders(shrimp, sales, customers)).toHaveLength(1);
  });
});

describe("edge cases fixed in the full audit (D116)", () => {
  it("adds months without rolling past the end of a short month", () => {
    expect(addMonths("2026-11-16", 6)).toBe("2027-05-16"); // the six-month line
    expect(addMonths("2026-08-31", -6)).toBe("2026-02-28"); // not Mar 3
    expect(addMonths("2027-05-31", -6)).toBe("2026-11-30"); // not Dec 1
  });

  it("never calls Dana's own phone order late", () => {
    const { incoming } = incomingFor(
      shrimp,
      [],
      [
        {
          id: 1,
          itemCode: shrimp.code,
          kind: "ordered" as const,
          qty: 200,
          orderDate: "2026-08-20", // + 12 weeks = Nov 12, already past
          note: "",
          handledOn: TODAY,
          rejectedPos: [],
        },
      ],
      12,
      TODAY,
    );
    expect(incoming.map((i) => [i.ref, i.estimate, i.late])).toEqual([
      ["Phone order", "2026-11-12", false],
    ]);
  });

  it("lets an older lot use up only the sales before it expires", () => {
    // 1 case a day. Lot A (100) expires in 14 days, so it sells only 14.
    // Lot B crosses the line in 27 days: 27 − 14 = 13 sell, 37 are left.
    const stock = stockFor(
      shrimp,
      [
        lot({ qty: 100, expiryDate: "2026-11-30" }),
        lot({ lotNo: "L2", qty: 50, expiryDate: "2027-06-13" }),
      ],
      TODAY,
    );
    const stuck = stuckLots(stock, 7, TODAY);
    expect(stuck.soonUnderSix.map((l) => [l.qty, l.unsold])).toEqual([
      [50, 37],
    ]);
  });

  it("doesn't call a gap under half a case a shortage (whole units, D30)", () => {
    // 10 a week × 14 weeks = 140 needed. 139 cases + 16 lb (0.8 of a 20 lb case)
    // is 0.2 short, which shows as 0 on screen, so it isn't 'Runs out soon'.
    const weekly10 = Array.from({ length: 8 }, (_, w) =>
      sale({
        shipDate: new Date(Date.UTC(2026, 8, 22 + 7 * w))
          .toISOString()
          .slice(0, 10),
        qty: 10,
      }),
    );
    const r = calcItem(
      shrimp,
      {
        items: [shrimp],
        lots: [lot({ qty: 139 }), lot({ lotNo: "L2", qty: 16, uom: "LB" })],
        pos: [],
        sales: weekly10,
        customers,
        handled: [],
      },
      TODAY,
    );
    expect(r.shortBy).toBe(0);
    expect(r.status).toBe("ok");
  });
});

describe("each extra week after the window (D118)", () => {
  it("lists the 4 forecast weeks right after the planning window", () => {
    const sales = Array.from({ length: 8 }, (_, w) =>
      sale({
        shipDate: new Date(Date.UTC(2026, 8, 22 + 7 * w))
          .toISOString()
          .slice(0, 10),
        qty: 43,
      }),
    );
    const a = afterPlanFor(
      shrimp,
      { items: [shrimp], lots: [], pos: [], sales, customers, handled: [] },
      14,
      TODAY,
    );
    expect(a).toEqual({
      from: "2027-02-22",
      weeks: [43, 43, 43, 43],
    });
  });
});
