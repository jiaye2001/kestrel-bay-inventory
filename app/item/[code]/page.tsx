// Controller for /item/SHR-1620: load the data, run the math for one item,
// hand the result to the view. No drawing here.
import { notFound } from "next/navigation";
import { connection } from "next/server";
import ItemPage from "@/views/item-page";
import { loadData, vendorContact } from "@/model/db";
import { calcItem } from "@/model/calc";
import { TODAY } from "@/model/config";
import { parseFrom } from "@/views/shared/item-href";

export default async function ItemController({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { code } = await params;
  const from = parseFrom((await searchParams).from); // only known keys (D188)
  await connection(); // always fresh, so a saved phone order shows right away
  const data = await loadData();
  let wanted: string;
  try {
    wanted = decodeURIComponent(code).trim().toUpperCase();
  } catch {
    notFound(); // a broken link like /item/%E0 gets "not found", not a crash (D116)
  }
  const item = data.items.find((i) => i.code === wanted);
  if (!item) notFound();

  const contact = await vendorContact(item.vendorCode);
  return (
    <ItemPage r={calcItem(item, data, TODAY)} contact={contact} from={from} />
  );
}
