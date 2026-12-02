// All of the app's SQL lives here (the one-time import, scripts/import.mts, has its own).
// Plain queries, values passed as parameters (decision D8). This file only loads and
// saves rows; the math is in calc.ts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { neon } from "@neondatabase/serverless";
import type { Data, Handled } from "./calc";

const sql = neon(process.env.DATABASE_URL!);

// Local development reads the five imported BlueTide tables from a file, so testing on
// localhost doesn't use Neon's monthly network allowance (D186). The live site (production)
// always reads Neon. `handled` is always read from Neon, so what Dana types shows everywhere.
// The file is written by `npm run import` and `npm run local-copy`, and is not committed.
const LOCAL_COPY = join(process.cwd(), ".local", "bluetide-tables.json");
const readsLocalCopy = () =>
  process.env.NODE_ENV !== "production" && existsSync(LOCAL_COPY);

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Tables = {
  items: Row[];
  lots: Row[];
  pos: Row[];
  sales: Row[];
  customers: Row[];
};

async function bluetideTables(): Promise<Tables> {
  const [items, lots, pos, sales, customers] = await Promise.all([
    sql`select code, description, category, storage, pack_size, sell_uom, vendor_code, status from items`,
    sql`select snapshot_date::text, item_code, location, lot_no, qty, uom, expiry_date::text, received_date::text, unit_cost from inventory_lots`,
    sql`select po_no, item_code, order_date::text, expected_date::text, qty_ordered, qty_received, uom, status
        from purchase_orders where status <> 'Cancelled'`,
    sql`select order_date::text, ship_date::text, customer_code, customer_name, item_code, qty, unit_price, status
        from sales_lines where status in ('INVOICED', 'OPEN')`,
    sql`select code, type from customers`,
  ]);
  return { items, lots, pos, sales, customers };
}

// Saves the five tables to the local file (run after an import).
export async function saveLocalCopy(): Promise<string> {
  mkdirSync(dirname(LOCAL_COPY), { recursive: true });
  writeFileSync(LOCAL_COPY, JSON.stringify(await bluetideTables()));
  return LOCAL_COPY;
}

// Postgres numeric comes back as text; make it a number.
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function loadData(): Promise<Data> {
  const [{ items, lots, pos, sales, customers }, handled] = await Promise.all([
    readsLocalCopy()
      ? (JSON.parse(readFileSync(LOCAL_COPY, "utf8")) as Tables)
      : bluetideTables(),
    sql`select id, item_code, kind, qty, order_date::text, note, handled_on::text, rejected_pos from handled`,
  ]);
  return {
    items: items.map((r) => ({
      code: r.code,
      description: r.description,
      category: r.category,
      storage: r.storage,
      packSize: r.pack_size,
      sellUom: r.sell_uom,
      vendorCode: r.vendor_code,
      status: r.status,
    })),
    lots: lots.map((r) => ({
      snapshotDate: r.snapshot_date,
      itemCode: r.item_code,
      location: r.location,
      lotNo: r.lot_no,
      qty: Number(r.qty),
      uom: r.uom,
      expiryDate: r.expiry_date,
      receivedDate: r.received_date,
      unitCost: n(r.unit_cost),
    })),
    pos: pos.map((r) => ({
      poNo: r.po_no,
      itemCode: r.item_code,
      orderDate: r.order_date,
      expectedDate: r.expected_date,
      qtyOrdered: Number(r.qty_ordered),
      qtyReceived: Number(r.qty_received),
      uom: r.uom,
      status: r.status,
    })),
    sales: sales.map((r) => ({
      orderDate: r.order_date,
      shipDate: r.ship_date,
      customerCode: r.customer_code,
      customerName: r.customer_name,
      itemCode: r.item_code,
      qty: Number(r.qty),
      unitPrice: n(r.unit_price),
      status: r.status,
    })),
    customers: customers.map((r) => ({ code: r.code, type: r.type })),
    handled: handled.map((r) => toHandled(r)),
  };
}

function toHandled(r: Record<string, unknown>): Handled {
  return {
    id: Number(r.id),
    itemCode: String(r.item_code),
    kind: r.kind as Handled["kind"],
    qty: n(r.qty),
    orderDate: (r.order_date as string | null) ?? null,
    note: String(r.note ?? ""),
    handledOn: String(r.handled_on),
    rejectedPos: (r.rejected_pos as string[]) ?? [],
  };
}

// ---------- Writes: only the `handled` table (decisions D12, D29) ----------

export async function insertHandled(h: {
  itemCode: string;
  kind: "ordered" | "know";
  qty: number | null;
  orderDate: string | null;
  note: string;
  handledOn: string;
}) {
  await sql`insert into handled (item_code, kind, qty, order_date, note, handled_on)
            values (${h.itemCode}, ${h.kind}, ${h.qty}, ${h.orderDate}, ${h.note}, ${h.handledOn})`;
}

export async function deleteHandled(id: number) {
  await sql`delete from handled where id = ${id}`;
}

// "Not this one": stop a phone order from auto-matching this PO.
export async function rejectMatch(id: number, po: string) {
  await sql`update handled set rejected_pos = array_append(rejected_pos, ${po}) where id = ${id}`;
}

export async function itemStatus(
  code: string,
): Promise<{ status: string } | null> {
  const rows = await sql`select status from items where code = ${code}`;
  return rows.length ? { status: String(rows[0].status) } : null;
}

// Phone and email for the item page, so Dana (or whoever covers for her) can call the vendor.
export async function vendorContact(
  code: string | null,
): Promise<{ phone: string | null; email: string | null } | null> {
  if (!code) return null;
  const rows = await sql`select phone, email from vendors where code = ${code}`;
  if (!rows.length || (!rows[0].phone && !rows[0].email)) return null;
  return { phone: rows[0].phone, email: rows[0].email };
}

// All vendors' phone and email, for the Vendors panel on the Monday screen (D61).
export async function vendorContacts(): Promise<
  Record<string, { phone: string | null; email: string | null }>
> {
  const rows = await sql`select code, phone, email from vendors`;
  return Object.fromEntries(
    rows.map((r) => [r.code, { phone: r.phone, email: r.email }]),
  );
}
