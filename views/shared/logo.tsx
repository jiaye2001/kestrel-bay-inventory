// The "KB · Kestrel Bay · Monday ordering" logo in the navy header of every page (D89).
export function Logo() {
  return (
    <>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-600 text-sm font-bold tracking-wide"
      >
        KB
      </span>
      <span className="whitespace-nowrap">Kestrel Bay</span>
      <span className="hidden font-normal text-navy-100 sm:inline">
        · Monday ordering
      </span>
    </>
  );
}
