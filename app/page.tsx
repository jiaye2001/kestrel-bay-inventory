// Dana's Home: loads the data, runs the math, hands rows to the screen.
import { connection } from "next/server";
import HomeScreen from "@/views/home";
import { loadData } from "@/model/db";
import { addMonths, calcAll, latestSnapshot } from "@/model/calc";
import { homeData } from "@/views/rows/home-data";
import { SIX_MONTH_LINE_MONTHS, TODAY } from "@/model/config";

export default async function Home() {
  await connection(); // always read fresh data, so "I've handled this" shows up right away
  const data = await loadData();
  const rows = homeData(calcAll(data, TODAY));
  return (
    <HomeScreen
      today={TODAY}
      stockDate={latestSnapshot(data.lots)}
      sixMonthLine={addMonths(TODAY, SIX_MONTH_LINE_MONTHS)}
      {...rows}
    />
  );
}
