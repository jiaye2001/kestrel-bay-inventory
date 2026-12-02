// One-time import: BlueTide CSV exports -> Neon Postgres.
//
//   npm run import
//
// Only fixes formats (decision D8): trims + uppercases item codes and merges the
// duplicates, turns "01/04/2026" into a real date, empty strings into null.
// It keeps every row (QA-HOLD, cancelled POs, samples, transfers...). The rules
// that leave those out live in model/calc.ts, so they can change without a re-import.
//
// Safe to run again: it empties the six data tables first. It never touches
// `handled`, which holds what Dana typed into the app.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";

const DATA_DIR = join(import.meta.dirname, "..", "kestrel-bay", "data");
const sql = neon(process.env.DATABASE_URL!);

type Row = Record<string, string>;

// Small CSV reader. Handles quoted fields with commas (vendors.csv addresses).
function readCsv(file: string): Row[] {
  const text = readFileSync(join(DATA_DIR, file), "utf8").replace(
    /^\uFEFF/,
    "",
  );
  const lines: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'; // "" inside quotes is one quote
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((f) => f !== "")) lines.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field || row.length) {
    row.push(field);
    lines.push(row);
  }

  const [head, ...body] = lines;
  return body.map((cells) =>
    Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ""])),
  );
}

// "COD-LOIN " and "cod-loin" are the same item.
const code = (raw: string) => raw.trim().toUpperCase();
const text = (v: string) => (v.trim() === "" ? null : v.trim());
const num = (v: string) => (v.trim() === "" ? null : Number(v));
// Sales mix "2026-11-15" and "01/04/2026" (month/day/year).
function date(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  throw new Error(`Unknown date format: "${v}"`);
}

// Inserts rows in batches of 500 with $1, $2... placeholders (never string-built values).
async function insert(table: string, cols: string[], rows: unknown[][]) {
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const values = batch
      .map(
        (_, r) =>
          `(${cols.map((_, c) => `$${r * cols.length + c + 1}`).join(", ")})`,
      )
      .join(", ");
    await sql.query(
      `insert into ${table} (${cols.join(", ")}) values ${values}`,
      batch.flat(),
    );
  }
  console.log(`  ${table}: ${rows.length} rows`);
}

async function main() {
  console.log("Creating tables (if missing)...");
  const schema = readFileSync(
    join(import.meta.dirname, "..", "db", "schema.sql"),
    "utf8",
  )
    .replace(/--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of schema) await sql.query(statement);

  console.log("Emptying data tables (handled is kept)...");
  await sql.query(
    "truncate vendors, items, customers, inventory_lots, purchase_orders, sales_lines restart identity",
  );

  console.log("Importing:");
  await insert(
    "vendors",
    ["code", "name", "country", "bluetide_lead_time", "phone", "email"],
    readCsv("vendors.csv").map((r) => [
      code(r.vendor_code),
      r.vendor_name.trim(),
      text(r.country),
      r.lead_time_days.trim(),
      text(r.phone),
      text(r.contact_email),
    ]),
  );

  // Merge duplicate item codes. Keep the row whose code was already clean
  // (e.g. "SAL-POR6" over "Sal-Por6"), and remember every original spelling.
  const items = new Map<string, { row: Row; raw: string[] }>();
  for (const r of readCsv("items.csv")) {
    const c = code(r.item_code);
    const seen = items.get(c);
    if (!seen) items.set(c, { row: r, raw: [r.item_code] });
    else {
      seen.raw.push(r.item_code);
      if (r.item_code === c) seen.row = r;
    }
  }
  await insert(
    "items",
    [
      "code",
      "description",
      "category",
      "storage",
      "pack_size",
      "sell_uom",
      "vendor_code",
      "shelf_life_months",
      "status",
      "raw_codes",
    ],
    [...items.entries()].map(([c, { row: r, raw }]) => [
      c,
      r.description.trim(),
      text(r.category),
      text(r.storage),
      text(r.pack_size),
      text(r.sell_uom),
      r.vendor_code ? code(r.vendor_code) : null,
      num(r.shelf_life_months),
      r.status.trim(),
      raw,
    ]),
  );

  await insert(
    "customers",
    ["code", "name", "type"],
    readCsv("customers.csv").map((r) => [
      code(r.customer_code),
      r.customer_name.trim(),
      text(r.customer_type),
    ]),
  );

  await insert(
    "inventory_lots",
    [
      "snapshot_date",
      "item_code",
      "raw_item_code",
      "location",
      "lot_no",
      "qty",
      "uom",
      "pack_date",
      "expiry_date",
      "received_date",
      "unit_cost",
    ],
    readCsv("inventory_on_hand.csv").map((r) => [
      date(r.snapshot_date),
      code(r.item_code),
      r.item_code,
      r.location.trim(),
      text(r.lot_no),
      num(r.qty),
      r.uom.trim(),
      date(r.pack_date),
      date(r.expiry_date),
      date(r.received_date),
      num(r.unit_cost),
    ]),
  );

  await insert(
    "purchase_orders",
    [
      "po_no",
      "line_no",
      "vendor_code",
      "item_code",
      "raw_item_code",
      "order_date",
      "expected_date",
      "qty_ordered",
      "qty_received",
      "uom",
      "unit_cost",
      "status",
    ],
    readCsv("purchase_orders.csv").map((r) => [
      r.po_no.trim(),
      num(r.line_no),
      code(r.vendor_code),
      code(r.item_code),
      r.item_code,
      date(r.order_date),
      date(r.expected_date),
      num(r.qty_ordered),
      num(r.qty_received),
      r.uom.trim(),
      num(r.unit_cost),
      r.status.trim(),
    ]),
  );

  await insert(
    "sales_lines",
    [
      "order_no",
      "line_no",
      "order_date",
      "ship_date",
      "customer_code",
      "customer_name",
      "item_code",
      "raw_item_code",
      "qty",
      "uom",
      "unit_price",
      "status",
    ],
    readCsv("sales_lines.csv").map((r) => [
      r.order_no.trim(),
      num(r.line_no),
      date(r.order_date),
      date(r.ship_date),
      code(r.customer_code),
      r.customer_name.trim(),
      code(r.item_code),
      r.item_code,
      num(r.qty),
      r.uom.trim(),
      num(r.unit_price),
      r.status.trim(),
    ]),
  );

  // Refresh the local copy that localhost reads, so it matches the new import (D186).
  const { saveLocalCopy } = await import("../model/db");
  console.log("Saved local copy:", await saveLocalCopy());
  console.log("Done.");
}

main().catch((e) => {
  console.error("Import failed:", e.message);
  process.exit(1);
});
