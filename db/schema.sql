-- Kestrel Bay inventory schema.
--
-- The six data tables stay close to the BlueTide exports. On import we only fix
-- formats: item codes are trimmed and uppercased (duplicates merge), dates become
-- real dates. Business rules (what's sellable, real lead times, what counts as a
-- sale) live in model/calc.ts and model/config.ts, not here.
--
-- raw_item_code keeps the code exactly as it came out of BlueTide, so we can show
-- where a merged code came from.

create table if not exists vendors (
  code text primary key,
  name text not null,
  country text,
  bluetide_lead_time text, -- as exported (e.g. "56", "", "2-3 wks"); NOT used for planning
  phone text,
  email text
);

-- Added after the first import; keeps an existing database in step.
alter table vendors add column if not exists phone text;
alter table vendors add column if not exists email text;

create table if not exists items (
  code text primary key,
  description text not null,
  category text,
  storage text, -- FROZEN or FRESH
  pack_size text, -- free text from BlueTide, e.g. "6x2.2lb", "10# cs"
  sell_uom text, -- CS or LB
  vendor_code text,
  shelf_life_months int,
  status text, -- raw value: Active, active, A, blank, DISC, Discontinued
  raw_codes text[] not null -- every BlueTide code merged into this one
);

create table if not exists customers (
  code text primary key,
  name text not null,
  type text -- RESTAURANT, GROCERY, INTERNAL, CRUISE
);

create table if not exists inventory_lots (
  id serial primary key,
  snapshot_date date not null, -- the export can hold two nights
  item_code text not null,
  raw_item_code text not null,
  location text not null, -- NB, PVD, HCS, QA-HOLD, DAMAGED
  lot_no text,
  qty numeric not null,
  uom text not null, -- CS or LB
  pack_date date,
  expiry_date date,
  received_date date,
  unit_cost numeric
);

create table if not exists purchase_orders (
  id serial primary key,
  po_no text not null,
  line_no int not null,
  vendor_code text,
  item_code text not null,
  raw_item_code text not null,
  order_date date not null,
  expected_date date, -- vendor's original promise in BlueTide; shown for comparison only
  qty_ordered numeric not null,
  qty_received numeric not null,
  uom text not null,
  unit_cost numeric,
  status text not null -- Open, Received, Closed, Cancelled
);

create table if not exists sales_lines (
  id serial primary key,
  order_no text not null, -- CM- prefix = credit memo (return)
  line_no int not null,
  order_date date not null,
  ship_date date,
  customer_code text,
  customer_name text,
  item_code text not null,
  raw_item_code text not null,
  qty numeric not null, -- negative = return
  uom text not null,
  unit_price numeric, -- 0 = sample
  status text not null -- INVOICED, OPEN, CANCELLED
);

-- The only table the app writes to: what Dana tells the app (decisions D12, D29).
create table if not exists handled (
  id serial primary key,
  item_code text not null,
  kind text not null check (kind in ('ordered', 'know')),
  qty numeric, -- phone orders only
  order_date date, -- phone orders only
  note text not null default '',
  handled_on date not null, -- the app's TODAY (config), never the system clock
  rejected_pos text[] not null default '{}', -- "not this one": POs that must not auto-match
  created_at timestamptz not null default now(),
  check (kind = 'know' or (qty > 0 and order_date is not null))
);
