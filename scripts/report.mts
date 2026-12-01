// Prints what the Monday screen would show, straight from calc.ts. For checking numbers.
//   npm run report
import { loadData } from "../model/db";
import { calcAll } from "../model/calc";
import { TODAY } from "../model/config";

const results = calcAll(await loadData(), TODAY);
const show = (status: string) => results.filter((r) => r.status === status);
const total = (ls: { qty: number; unsold?: number }[]) =>
  Math.round(ls.reduce((t, l) => t + (l.unsold ?? l.qty), 0));

console.log("ORDER NOW");
for (const r of show("order").sort((a, b) =>
  (a.runsOut ?? "").localeCompare(b.runsOut ?? ""),
)) {
  console.log(
    `  ${r.item.code.padEnd(10)} runs out ${r.runsOut}  arrives ${r.earliestArrival}  short ${r.shortBy} ${r.unit}` +
      `  (weekly ${r.demand.weekly}, on hand ${Math.round(r.onHand)}, ${r.vendorLabel})`,
  );
}

console.log("DEPENDS ON A LATE SHIPMENT");
for (const r of show("late")) {
  const late = r.incoming.filter((i) => i.late).map((i) => `${i.ref} ${i.qty}`);
  console.log(
    `  ${r.item.code.padEnd(10)} on hand ${Math.round(r.onHand)}  runs out ${r.runsOut}  short ${r.shortBy}  late: ${late.join(", ")}`,
  );
}

console.log("STUCK WITH");
for (const r of show("stuck").sort((a, b) => b.stuckValue - a.stuckValue)) {
  console.log(
    `  ${r.item.code.padEnd(12)} $${r.stuckValue}  under6 ${total(r.stuck.underSix)}  soon ${total(r.stuck.soonUnderSix)}` +
      `  expired ${total(r.stuck.expired)}  harbor ${r.harborTooLong ? (r.harborTooLong.weeksOfCover ?? "no sales") + "wk" : "-"}` +
      `  ${r.demand.stopped ? "stopped, last sale " + r.demand.lastSale : ""}`,
  );
}

console.log(
  "OK:",
  show("ok")
    .map((r) => r.item.code)
    .join(" "),
);

const shrimp = results.find((r) => r.item.code === "SHR-2125");
if (shrimp) {
  console.log("\nSHR-2125 demand:", shrimp.demand);
  console.log(
    "SHR-2125 end stock by week:",
    shrimp.weeks.map((w) => w.endStock).join(" "),
  );
}

console.log("\nFLAGS:");
for (const r of results.filter((x) => x.flags.length))
  console.log(" ", r.item.code, r.flags);
