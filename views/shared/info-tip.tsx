"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// ⓘ that explains a rule. Opens on hover (laptop) or tap (phone).
// The tip is placed so it always fits on the screen, on a laptop or a phone (D111).
// It is drawn on the page's top layer (a portal to <body>), fixed to the screen, so no card
// or folded section around the ⓘ can cut it off, in any browser (D157, D204).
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
  const [place, setPlace] = useState<{
    left: number;
    width: number;
    top: number;
    measured: boolean;
  }>({ left: 0, top: 0, width: TIP_WIDTH, measured: false });
  const ref = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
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
      // First drawn under the ⓘ, invisible, so its real height can be measured below.
      setPlace({ left: fits, top: box.top + 28, width, measured: false });
    }
    setOpenState(v);
  };
  // Once drawn, the tip's real height is known (it depends on the text, the width and the
  // browser's text size): under the ⓘ if it fits, else above it, else pinned inside the
  // window over the ⓘ, so the whole tip is always on screen (D193, D203).
  useLayoutEffect(() => {
    if (!open || place.measured || !tipRef.current || !ref.current) return;
    const height = tipRef.current.getBoundingClientRect().height;
    const box = ref.current.getBoundingClientRect();
    const below = box.top + 28;
    const above = box.top - 4 - height;
    const top =
      below + height <= window.innerHeight - EDGE
        ? below
        : above >= EDGE
          ? above
          : Math.max(EDGE, window.innerHeight - EDGE - height);
    setPlace({ ...place, top, measured: true });
  }, [open, place]);
  // A fixed tip would stay put while the page scrolls, so scrolling closes it. On a phone a
  // tap anywhere else closes it too: a tapped button does not always lose focus there (D203).
  useEffect(() => {
    if (!open) return;
    const close = () => setOpenState(false);
    const closeOutside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !tipRef.current?.contains(t)) close();
    };
    window.addEventListener("scroll", close, { passive: true, capture: true });
    document.addEventListener("pointerdown", closeOutside, true);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      document.removeEventListener("pointerdown", closeOutside, true);
    };
  }, [open]);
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
      {open &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            style={{
              left: place.left,
              top: place.top,
              width: place.width,
              visibility: place.measured ? "visible" : "hidden",
            }}
            className={`fade-in fixed z-50 whitespace-normal rounded-md bg-navy-900 px-3 py-2 text-left text-sm font-normal leading-relaxed text-white shadow-lg`}
          >
            {text}
          </span>,
          document.body,
        )}
    </span>
  );
}
