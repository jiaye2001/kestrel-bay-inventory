// Controller for /item/SHR-1620: load the data, run the math for one item,
// hand the result to the view. No drawing here.
import { notFound } from "next/navigation";
import { connection } from "next/server";
import ItemPage from "@/views/item-page";
import { loadData, vendorContact } from "@/model/db";
import { calcItem, isFrozen } from "@/model/calc";
import { TODAY } from "@/model/config";

export default async function ItemController({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  await connection(); // always fresh, so a saved phone order shows right away
  const data = await loadData();
  const item = data.items.find((i) => i.code === decodeURIComponent(code).trim().toUpperCase());
  if (!item) notFound();

  const items = data.items.filter(isFrozen).map((i) => ({ code: i.code, name: i.description }));
  const contact = await vendorContact(item.vendorCode);
  return <ItemPage r={calcItem(item, data, TODAY)} items={items} contact={contact} />;
}
