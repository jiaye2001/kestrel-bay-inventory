// How dates and numbers are written on every screen. Dates are ISO "YYYY-MM-DD" and
// always read as UTC, so the server and the browser print the same day.
// Safe for the browser: no calculation code is imported here.

const date = (iso: string) => new Date(iso + "T00:00:00Z");
const write = (iso: string, options: Intl.DateTimeFormatOptions) =>
  date(iso).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

// "Nov 26" ("—" when there is no date)
export const day = (iso: string | null) =>
  iso ? write(iso, { month: "short", day: "numeric" }) : "—";

// "Nov 26, 2026"
export const dayYear = (iso: string) =>
  write(iso, { month: "short", day: "numeric", year: "numeric" });

// "Feb 24 – Apr 2, 2027", or "Dec 5, 2026 – Jan 3, 2027" across a new year; one date if same.
export const dayRange = (from: string, to: string) =>
  from === to
    ? dayYear(from)
    : from.slice(0, 4) === to.slice(0, 4)
      ? `${day(from)} – ${dayYear(to)}`
      : `${dayYear(from)} – ${dayYear(to)}`;

// "Monday, November 16, 2026"
export const longDay = (iso: string) =>
  write(iso, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

// "Jun 2025"
export const monthYear = (iso: string) =>
  write(iso, { month: "short", year: "numeric" });

// "November"
export const month = (iso: string) => write(iso, { month: "long" });

// Same as calc.ts addDays, for code that runs in the browser.
export function addDays(iso: string, days: number): string {
  const d = date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Whole units with thousands separators, so Dana can check the math on a calculator (D30).
export const num = (n: number) => Math.round(n).toLocaleString("en-US");

// "$1,234"
export const money = (n: number) => "$" + num(n);

// "tel:+842925550142": a phone link without the spaces.
export const telHref = (phone: string) => `tel:${phone.replace(/\s/g, "")}`;

// "1 week", not "1 weeks".
export const weeks = (n: number | null) => `${n} ${n === 1 ? "week" : "weeks"}`;

// "a day" / "3 days" between two ISO dates (0 days when there is no start date).
export function daysApart(from: string | null, to: string): string {
  const n = from
    ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
    : 0;
  return n === 1 ? "a day" : `${n} days`;
}
