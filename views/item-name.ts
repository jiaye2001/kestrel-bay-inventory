// BlueTide types item names in capitals ("LOBSTER TAIL 5-6OZ CW"), which is tiring to read.
// Show them in normal case, but keep the trade abbreviations Dana knows in capitals.
// Display only: the stored name and the item code never change.
const KEEP_UPPER = new Set([
  "ATL", // Atlantic
  "CK", // cooked
  "CW", // cold water
  "D", // trim grade
  "E", // trim grade
  "EZ", // easy peel
  "EZP",
  "HLSO", // headless, shell on
  "IQF", // individually quick frozen
  "NAV",
  "P&D", // peeled and deveined
  "PBO", // pin bone out
  "PUD", // peeled, undeveined
  "SKLS", // skinless
]);
const UNITS: Record<string, string> = { OZ: "oz", LB: "lb" };

function word(raw: string): string {
  const [, open, w, close] = raw.match(/^(\(?)(.*?)(\)?)$/)!; // keep "(NAV)" brackets around the word
  return open + plain(w) + close;
}

function plain(w: string): string {
  const up = w.toUpperCase();
  if (KEEP_UPPER.has(up)) return up;
  if (/\d/.test(w)) return w.toLowerCase().replace(/^u(?=\d)/, "U"); // "5-6OZ" -> "5-6oz", "U12/15" stays
  if (/^[A-Z]\/[A-Z]+$/i.test(w)) return up; // "T/ON", "S/ON"
  return UNITS[up] ?? w.toLowerCase();
}

// U+2011, a hyphen the browser won't break a line at: "tail-on" and "5-8oz" stay whole (D119).
export const NB_HYPHEN = "\u2011";

export function itemName(raw: string): string {
  const s = raw.trim().split(/\s+/).map(word).join(" ");
  return (s.charAt(0).toUpperCase() + s.slice(1)).replace(/-/g, NB_HYPHEN);
}

// For the find box: Dana types an ordinary "-".
export function plainName(name: string): string {
  return name.replaceAll(NB_HYPHEN, "-");
}
