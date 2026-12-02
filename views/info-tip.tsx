"use client";
import { useRef, useState } from "react";

// ⓘ that explains a rule. Opens on hover (laptop) or tap (phone).
// The tip is placed so it always fits on the screen, on a laptop or a phone (D111).
const TIP_WIDTH = 320; // wider for the bigger text (D119)
const EDGE = 8; // px kept clear of the screen edge

export default function InfoTip({
  text,
  alignRight,
}: {
  text: string;
  alignRight?: boolean;
}) {
  const [open, setOpenState] = useState(false);
  const [place, setPlace] = useState({ left: 0, width: TIP_WIDTH });
  const ref = useRef<HTMLSpanElement>(null);
  const setOpen = (v: boolean) => {
    if (v && ref.current) {
      const box = ref.current.getBoundingClientRect();
      const width = Math.min(TIP_WIDTH, window.innerWidth - 2 * EDGE);
      // Start under the ⓘ (or end at it, for columns on the right), then slide it back on screen.
      const wanted = alignRight ? box.right - width : box.left;
      const fits = Math.min(
        Math.max(wanted, EDGE),
        window.innerWidth - EDGE - width,
      );
      setPlace({ left: fits - box.left, width });
    }
    setOpenState(v);
  };
  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label="How this is calculated"
        aria-expanded={open}
        // Mouse: hover already opened it, so a click keeps it open. Touch: a tap toggles it.
        onClick={(e) => {
          const mouse = (e.nativeEvent as PointerEvent).pointerType === "mouse";
          setOpen(mouse ? true : !open);
        }}
        // Hover only for a real mouse; on a phone a tap fires both, which would open then close.
        onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
        onBlur={() => setOpen(false)}
        // A small, light circle so a row of headers isn't full of rings, inside a 28px
        // tap area so it's still easy to hit on a phone (D141).
        className="group -my-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
      >
        <span className="flex h-4 w-4 items-center justify-center rounded-full text-[0.65rem] font-semibold leading-none text-navy-600 ring-1 ring-navy-600/60 transition-colors group-hover:bg-navy-50 group-hover:ring-navy-600">
          i
        </span>
      </button>
      {open && (
        <span
          role="tooltip"
          style={{ left: place.left, width: place.width }}
          className={`fade-in absolute top-7 z-10 whitespace-normal rounded-md bg-navy-900 px-3 py-2 text-left text-sm font-normal leading-relaxed text-white shadow-lg`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
