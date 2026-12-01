/** Cells that a spreadsheet could run as a formula are neutralised. */
export function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
export const toCsv = (columns, rows) => [columns.map(([, label]) => csvCell(label)).join(','), ...rows.map((r) => columns.map(([k]) => csvCell(r[k])).join(','))].join('\r\n');
