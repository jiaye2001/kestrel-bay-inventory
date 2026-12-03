"use client";
// The one table every Monday list uses: rows on a laptop, stacked cards on a phone.
import InfoTip from "@/views/shared/info-tip";

export type Head = {
  label: string;
  info?: string;
  underNameOnPhone?: boolean; // phone card: a small gray line under the name, no label (D86)
  wideOnPhone?: boolean; // phone card: the full card width, for longer sentences (D97)
  width?: string; // laptop column width as a Tailwind class, e.g. "w-[10%]"; others share the rest (D105)
};

// A cell with nothing to say: blank on laptop, left out of phone cards (D86).
const isEmpty = (c: React.ReactNode) =>
  c === null || c === undefined || c === "—";
export type TableRow = { key: string; cells: React.ReactNode[] };
export type TableGroup = { title: string | null; rows: TableRow[] };

// One table on laptop (group titles as divider rows, so columns line up),
// stacked cards on phone (column headers become labels).
export function Table({
  head,
  groups,
}: {
  head: Head[];
  groups: TableGroup[];
}) {
  // Phone card title: the first column that isn't drawn under the name.
  const titleAt = Math.max(
    0,
    head.findIndex((h) => !h.underNameOnPhone),
  );
  return (
    <>
      <table className="hidden w-full table-fixed text-base sm:table">
        <colgroup>
          <col className={head[0].width ?? "w-[30%]"} />
          {head.slice(1).map((h) => (
            <col key={h.label} className={h.width} />
          ))}
        </colgroup>
        <thead>
          <tr className="border-b border-neutral-300 text-left text-base text-neutral-800">
            {head.map((h, i) => (
              <th
                key={h.label}
                scope="col"
                className="px-2 py-2 align-bottom font-semibold first:pl-3"
              >
                {/* A narrow laptop wraps the header onto two lines instead of letting it
                    run into the next column; the ⓘ stays with the last word (D158). */}
                {h.label.split(" ").slice(0, -1).join(" ")}{" "}
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  {h.label.split(" ").slice(-1)[0]}
                  {h.info && (
                    <InfoTip text={h.info} alignRight={i >= head.length - 2} />
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.title ?? "all"}>
            {g.title && (
              <tr>
                <th
                  colSpan={head.length}
                  scope="colgroup"
                  className="border-t border-neutral-300 bg-neutral-50 px-3 py-2 text-left text-sm font-semibold text-neutral-700"
                >
                  {g.title}
                </th>
              </tr>
            )}
            {g.rows.map((r) => (
              <tr
                key={r.key}
                className="border-b border-neutral-100 transition-colors duration-300 hover:bg-navy-50"
              >
                {r.cells.map((c, i) => (
                  <td
                    key={i}
                    className={`px-2 py-2 align-top ${i === 0 ? "pl-3" : ""}`}
                  >
                    {c === "—" ? (
                      <span aria-label="none" className="text-neutral-600">
                        —
                      </span>
                    ) : (
                      c
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      <div className="sm:hidden">
        {groups.map((g) => (
          <div key={g.title ?? "all"}>
            {g.title && (
              <h3 className="mb-2 mt-4 rounded-md border-t-2 border-navy-800 bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-900 first:mt-0">
                {g.title}
              </h3>
            )}
            <div className="space-y-2">
              {g.rows.map((r) => (
                <div
                  key={r.key}
                  className="rounded-md bg-neutral-50 px-3 py-2 text-sm"
                >
                  <div className="mb-1">
                    {r.cells[titleAt]}
                    {r.cells.map((c, i) =>
                      head[i].underNameOnPhone && !isEmpty(c) ? (
                        <div key={i} className="text-sm text-neutral-700">
                          {c}
                        </div>
                      ) : null,
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {r.cells
                      .map((c, i) => ({ c, h: head[i], i }))
                      .filter(
                        ({ c, h, i }) =>
                          i !== titleAt && !h.underNameOnPhone && !isEmpty(c),
                      )
                      .map(({ c, h }, i) => (
                        <div
                          key={h.label}
                          className={h.wideOnPhone ? "col-span-2" : undefined}
                        >
                          {/* The ⓘ stays with the last word, as in the laptop header, so a
                              narrow card (the Done group) wraps between words instead of
                              leaving the ⓘ alone at the far right (D158, D203). */}
                          <dt className="text-sm text-neutral-700">
                            {h.label.split(" ").slice(0, -1).join(" ")}{" "}
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              {h.label.split(" ").slice(-1)[0]}
                              {h.info && (
                                <InfoTip
                                  text={h.info}
                                  alignRight={i % 2 === 1}
                                />
                              )}
                            </span>
                          </dt>
                          <dd>{c}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
