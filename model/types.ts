// The input rows: the shapes of the database tables the math reads.

// ---------- Input rows (shapes of the database tables) ----------

export type Item = {
  code: string;
  description: string;
  category?: string | null; // as typed in BlueTide: "Shrimp", "SHRIMP", "shrimp"...
  storage: string | null;
  packSize: string | null;
  sellUom: string | null;
  vendorCode: string | null;
  status: string;
};
export type Lot = {
  snapshotDate: string;
  itemCode: string;
  location: string;
  lotNo: string | null;
  qty: number;
  uom: string;
  expiryDate: string | null;
  receivedDate?: string | null; // when it came in: how long it has sat at Harbor (D98)
  unitCost: number | null;
};
export type Po = {
  poNo: string;
  itemCode: string;
  orderDate: string;
  expectedDate: string | null;
  qtyOrdered: number;
  qtyReceived: number;
  uom: string;
  status: string;
};
export type Sale = {
  orderDate: string;
  shipDate: string | null;
  customerCode: string | null;
  customerName: string | null;
  itemCode: string;
  qty: number;
  unitPrice: number | null;
  status: string;
};
export type Customer = { code: string; type: string | null };
export type Handled = {
  id: number;
  itemCode: string;
  kind: "ordered" | "know";
  qty: number | null;
  orderDate: string | null;
  note: string;
  handledOn: string;
  rejectedPos: string[];
};
export type Data = {
  items: Item[];
  lots: Lot[];
  pos: Po[];
  sales: Sale[];
  customers: Customer[];
  handled: Handled[];
};
