// Dana's Monday screen: loads the data, runs the math, hands rows to the screen.
import { connection } from "next/server";
import MondayScreen from "@/views/monday-screen";
import { loadData } from "@/model/db";
import { addMonths, calcAll, isFrozen, latestSnapshot } from "@/model/calc";
import { mondayData } from "@/views/rows";
import { SIX_MONTH_LINE_MONTHS, TODAY } from "@/model/config";

export default async function Home() {
  await connection(); // always read fresh data, so "I've handled this" shows up right away
  const data = await loadData();
  const rows = mondayData(calcAll(data, TODAY));
  const items = data.items.filter(isFrozen).map((i) => ({ code: i.code, name: i.description }));
  return (
    <MondayScreen
      today={TODAY}
      stockDate={latestSnapshot(data.lots)}
      sixMonthLine={addMonths(TODAY, SIX_MONTH_LINE_MONTHS)}
      items={items}
      {...rows}
    />
  );
}
