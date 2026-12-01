"use client";
// "Download for Excel": saves what a table shows as a CSV file that Excel opens directly.
// Dana lives in Excel; this lets her keep a copy, forward it to Walt, or print it.

type Cell = string | number | null | undefined;

function toCsv(header: string[], rows: Cell[][]): string {
  const cell = (v: Cell) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export default function DownloadButton(props: {
  file: string;
  header: string[];
  rows: Cell[][];
}) {
  const download = () => {
    // The BOM at the start tells Excel the file is UTF-8 (for names like "Austral Frío").
    const blob = new Blob(["﻿" + toCsv(props.header, props.rows)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = props.file;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      type="button"
      onClick={download}
      className="rounded-md px-3 py-1 text-base text-navy-800 ring-1 ring-navy-600 transition-colors duration-300 hover:bg-navy-50"
    >
      Download for Excel
    </button>
  );
}
