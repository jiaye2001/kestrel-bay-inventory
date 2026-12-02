// Links to an item page remember where they came from, so the item page's breadcrumb leads
// back there: "Home › Stock to clear › SAL-POR6" (D188). Only these keys are accepted.
export const FROM_TABLES = {
  order: "Runs out soon",
  late: "Late orders",
  stuck: "Stock to clear",
  all: "All items",
} as const;
export type FromTable = keyof typeof FROM_TABLES;
export type From = FromTable | "home";

export function itemHref(code: string, from: From): string {
  return `/item/${encodeURIComponent(code)}?from=${from}`;
}

// Anything else (a shared or typed link) counts as no origin: the trail goes through All items.
export function parseFrom(value: unknown): From | null {
  return value === "home" || (typeof value === "string" && value in FROM_TABLES)
    ? (value as From)
    : null;
}
