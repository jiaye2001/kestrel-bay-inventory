// Dana's Monday screen: loads the data, runs the math, hands rows to the screen.
import { connection } from "next/server";
import MondayScreen from "@/views/monday-screen";
import { loadData, vendorContacts } from "@/model/db";
import { addMonths, calcAll, latestSnapshot } from "@/model/calc";
import { mondayData } from "@/views/rows";
import { SIX_MONTH_LINE_MONTHS, TODAY, VENDORS } from "@/model/config";

export default async function Home() {
  await connection(); // always read fresh data, so "I've handled this" shows up right away
  const data = await loadData();
  const rows = mondayData(calcAll(data, TODAY));
  // The five vendors Dana orders from: real lead times from config, contacts from BlueTide (D61).
  const contacts = await vendorContacts();
  const vendors = Object.entries(VENDORS).map(([code, v]) => ({
    code,
    name: v.name,
    region: v.region,
    leadWeeks: v.leadWeeks,
    phone: contacts[code]?.phone ?? null,
    email: contacts[code]?.email ?? null,
  }));
  return (
    <MondayScreen
      today={TODAY}
      stockDate={latestSnapshot(data.lots)}
      sixMonthLine={addMonths(TODAY, SIX_MONTH_LINE_MONTHS)}
      vendors={vendors}
      {...rows}
    />
  );
}
