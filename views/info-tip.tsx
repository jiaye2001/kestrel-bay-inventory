"use client";
import { useState } from "react";

// ⓘ that explains a rule. Opens on hover (laptop) or tap (phone).
export default function InfoTip({
  text,
  alignRight,
}: {
  text: string;
  alignRight?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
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
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-navy-600 ring-1 ring-navy-600 hover:bg-navy-50"
      >
        i
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute ${alignRight ? "right-0" : "left-0"} top-7 z-10 w-72 whitespace-normal rounded-md bg-navy-900 px-3 py-2 text-left text-sm font-normal leading-relaxed text-white shadow-lg`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
