// Handled notes: the quick pick Dana tapped ("Dumping") is saved at the start of the note.
// Safe for the browser: the item page's notes and the form both use it.

// The quick picks on the handled form for Stock to clear (D151); the Harbor one only shows
// for items with stock at Harbor.
export const MOVE_OUT_OF_HARBOR = "Moving out of Harbor";
export const QUICK_PICKS = ["Discounting", "Dumping", MOVE_OUT_OF_HARBOR];

// "Dumping. Sold 60 at a discount" -> what was done, and the rest of the note (D151, D174).
export function splitNote(note: string): { label: string; rest: string } {
  const pick = QUICK_PICKS.find((q) => note.startsWith(`${q}.`));
  return pick
    ? { label: pick, rest: note.slice(pick.length + 1).trim() }
    : { label: "Handled, no order", rest: note.trim() };
}
