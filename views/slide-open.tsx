"use client";
// Every part of the app that opens and shuts slides the same way, so it feels like one
// app (D128, D146). Use SlideOpen for anything you open in place; Expander for a titled
// row (the item page's On hand / Sales / On order / Show the math); ShowMore for a small
// "Show N …" link. No motion for people who turned animations off.
import { useState } from "react";

// The grid row goes from 0fr to 1fr, so the height follows the content. While shut, the
// content can't be tabbed into or read out.
export function SlideOpen({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      aria-hidden={!open}
      inert={!open}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

// A row with a title on the left and a summary on the right; the body slides open below.
export function Expander({
  title,
  summary,
  children,
}: {
  title: React.ReactNode;
  summary: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-neutral-200 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-baseline justify-between gap-3 px-5 py-3 text-left hover:bg-navy-50"
      >
        <span className="font-semibold text-navy-800">
          <span
            aria-hidden="true"
            className={`mr-2 inline-block transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
          >
            ›
          </span>
          {title}
        </span>
        <span className="text-right text-neutral-700">{summary}</span>
      </button>
      <SlideOpen open={open}>{children}</SlideOpen>
    </div>
  );
}

// "Show 7 orders" / "Hide orders": a small link that slides a list open under itself.
export function ShowMore({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1 text-sm">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="text-navy-600 hover:underline"
      >
        {open ? "Hide ▴" : `${label} ▾`}
      </button>
      <SlideOpen open={open}>{children}</SlideOpen>
    </div>
  );
}
