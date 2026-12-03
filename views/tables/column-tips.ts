// The ⓘ tips under the table column headers. Numbers come from model/config.ts.
import { SIX_MONTH_LINE_MONTHS, VENDORS } from "@/model/config";
import { day } from "@/views/shared/format";
import { WAS_DUE_TIP } from "@/views/shared/tips";

// The ⓘ next to a column header holds only a rule the screen can't show, in one
// sentence; everything else is said on the screen itself (D102). Numbers come from
// model/config.ts, so changing a rule there also changes what the screen says.
const regions = Object.values(VENDORS);
// "2 weeks for Vietnam and Chile, 1 for Canada, Alaska and Maine" (D103).
const list = (xs: string[]) =>
  xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0];
const extraByVendor = [...new Set(regions.map((v) => v.extraWeeks))]
  .sort((a, b) => b - a)
  .map(
    (w, i) =>
      `${w}${i === 0 ? (w === 1 ? " week" : " weeks") : ""} for ${list(regions.filter((v) => v.extraWeeks === w).map((v) => v.region))}`,
  )
  .join(", ");
export const ON_ORDER_TIP =
  "Open orders on the way: the total, with the next arrival date. Late orders are not counted.";
export const ON_HAND_TIP = "Sellable stock. Expired stock not counted.";

// sixMonthLine comes from the server (page.tsx), so no calculation code runs in the browser.
export const makeInfo = (sixMonthLine: string) => ({
  arrives: `Today plus the real lead time (${regions.map((v) => `${v.region} ${v.leadWeeks} weeks`).join(", ")}).`,
  orderAtLeast: `Minimum order: covers the lead time plus extra stock (${extraByVendor}). The item page shows what each further week needs.`,
  wasDue: WAS_DUE_TIP,
  ourEstimate: `Order date plus the real lead time (${regions.map((v) => `${v.region} ${v.leadWeeks} weeks`).join(", ")}). This date has passed, so the order counts as late. Actual arrival date is unknown.`,
  runsOut: "Sellable stock plus orders on the way. Late orders not counted.",
  whatsWrong: `Estimated from the sales forecast, soonest-expiring cases sold first. Under ${SIX_MONTH_LINE_MONTHS} months means it expires before ${day(sixMonthLine)}, ${sixMonthLine.slice(0, 4)}.`,
  expiresOn:
    "Expiry dates of the lots lost, first to last: lots already expired, then lots that will not sell in time. The item page lists each lot with its cases.",
  underSix: `Expires before ${day(sixMonthLine)}, ${sixMonthLine.slice(0, 4)}, so it cannot be sold at full price. "Soon": cases that pass that date before they sell. The item page shows each lot's date.`,
});
export type Info = ReturnType<typeof makeInfo>;
