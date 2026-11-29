/**
 * CSV reports that open cleanly in Excel and Google Sheets.
 * - Every cell is quoted; quotes inside are doubled.
 * - Cells starting with = + - @ (or tab/CR) get a leading apostrophe, so text a
 *   shopper typed at checkout can't run as a spreadsheet formula.
 * - A byte-order mark makes Excel read the file as UTF-8.
 */
const cell = (value: unknown) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const toCsv = (header: string[], rows: unknown[][]) =>
  "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");

/** Save a CSV in the browser. */
export const downloadCsv = (filename: string, csv: string) => {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
