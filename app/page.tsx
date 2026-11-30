// Dana's Monday screen: loads the data, runs the math, hands rows to the screen.
import { connection } from "next/server";
import MondayScreen from "./monday-screen";
import { loadData } from "@/lib/db";
import { calcAll, isFrozen, latestSnapshot } from "@/lib/calc";
import { mondayData } from "@/lib/view";
import { TODAY } from "@/lib/config";

export default async function Home() {
  await connection(); // always read fresh data, so "I've handled this" shows up right away
  const data = await loadData();
  const rows = mondayData(calcAll(data, TODAY));
  const items = data.items.filter(isFrozen).map((i) => ({ code: i.code, name: i.description }));
  return <MondayScreen today={TODAY} stockDate={latestSnapshot(data.lots)} items={items} {...rows} />;
}
