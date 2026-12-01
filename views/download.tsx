"use client";
// "Download for Excel": saves what a table shows as a CSV file that Excel opens directly.
// Only on All items (D92): the app does the math; this is for sharing a copy (forward to
// Walt, print, check the numbers), not for working in Excel again.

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
      // A quiet link, not a button: a convenience, not the main thing to do (D75).
      className="text-sm text-navy-600 hover:underline"
    >
      Download for Excel
    </button>
  );
}
