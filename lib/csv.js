/** Cells that a spreadsheet could run as a formula are neutralised. */
export function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
export const toCsv = (columns, rows) => [columns.map(([, label]) => csvCell(label)).join(','), ...rows.map((r) => columns.map(([k]) => csvCell(r[k])).join(','))].join('\r\n');

/** Reads CSV text, including quoted cells with commas, quotes and new lines. Returns rows of cells. */
export function parseCsv(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const rows = []; let row = []; let cell = ''; let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (quoted) throw new Error('A quotation mark is not closed.');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
/** CSV text to objects keyed by the header row. Blank lines are dropped; "line" is the spreadsheet row number. */
export function csvObjects(text) {
  const [head, ...body] = parseCsv(text);
  if (!head) return { columns: [], rows: [] };
  const columns = head.map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const rows = body.map((cells, i) => ({ line: i + 2, cells }))
    .filter((r) => r.cells.some((v) => v.trim() !== ''))
    // Undo the apostrophe that csvCell adds in front of formula-like text.
    .map((r) => ({ line: r.line, data: Object.fromEntries(columns.map((k, n) => [k, String(r.cells[n] ?? '').replace(/^'(?=[=+\-@])/, '').trim()])) }));
  return { columns, rows };
}
