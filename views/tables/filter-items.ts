// The find box filter, shared by the overview's Find an item and the All items table.
import { plainName } from "@/views/shared/item-name";
import type { AllItemRow } from "@/views/rows/types";

// category: null = nothing picked yet, ALL = the "All" button, otherwise one category.
export const ALL = "__all__";

export function filterItems(
  rows: AllItemRow[],
  filter: string,
  category: string | null,
) {
  const q = filter.trim().toUpperCase();
  return rows.filter(
    (r) =>
      (!category || category === ALL || r.category === category) &&
      (!q ||
        r.code.includes(q) ||
        plainName(r.name).toUpperCase().includes(q) ||
        r.vendor.toUpperCase().includes(q)),
  );
}
