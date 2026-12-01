// Stock spreadsheet and bulk stock rules. Pure code.
import { csvObjects, toCsv } from './csv';

export const STOCK_COLUMNS = ['slug', 'product', 'sku', 'size', 'current_stock', 'new_stock', 'add_stock'];
export const MAX_STOCK_ROWS = 3000;
const sizeSort = (a, b) => a.localeCompare(b, undefined, { numeric: true });

export function exportStock(products) {
  const rows = products.flatMap((p) => Object.keys(p.sizes || {}).sort(sizeSort).map((size) => ({ slug: p.slug, product: p.name, sku: p.sku || '', size, current_stock: Number(p.sizes[size]) || 0, new_stock: '', add_stock: '' })));
  return toCsv(STOCK_COLUMNS.map((c) => [c, c]), rows);
}
const whole = (v) => (/^\d{1,6}$/.test(v) ? Number(v) : null);

/**
 * new_stock sets the number; add_stock adds a delivery. Every existing size must still match current_stock,
 * so a sale made after the download (or uploading the same file twice) cannot change stock by mistake.
 */
export function planStock(text, products) {
  const { columns, rows } = csvObjects(text);
  for (const need of ['slug', 'size', 'current_stock']) if (!columns.includes(need)) throw new Error(`The column "${need}" is missing. Download the stock file and edit that.`);
  if (rows.length > MAX_STOCK_ROWS) throw new Error(`Upload ${MAX_STOCK_ROWS} rows or fewer at a time.`);
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const seen = new Set();
  const plan = { changes: [], same: 0, conflicts: [], errors: [] };
  for (const { line, data } of rows) {
    const set = data.new_stock || ''; const add = data.add_stock || '';
    if (!set && !add) { plan.same += 1; continue; }
    const fail = (why) => plan.errors.push(`Row ${line}: ${why}`);
    const p = bySlug.get(data.slug);
    const size = String(data.size || '').trim();
    if (!p) { fail(`no product with slug "${data.slug}".`); continue; }
    if (!size || size.length > 12) { fail('fill in the size.'); continue; }
    if (seen.has(p.id + '|' + size)) { fail(`${p.name} size ${size} appears twice.`); continue; }
    seen.add(p.id + '|' + size);
    if (set && add) { fail('use new_stock or add_stock, not both.'); continue; }
    if (set && whole(set) === null) { fail('new_stock must be a whole number, 0 or more.'); continue; }
    if (add && !/^\+?\d{1,6}$/.test(add)) { fail('add_stock must be a whole number. To reduce stock use new_stock.'); continue; }
    const exists = Object.prototype.hasOwnProperty.call(p.sizes || {}, size);
    const live = exists ? Number(p.sizes[size]) || 0 : null;
    const was = data.current_stock === '' ? null : whole(data.current_stock);
    if (data.current_stock && was === null) { fail('keep the downloaded current_stock number.'); continue; }
    if (live !== was) { plan.conflicts.push(`Row ${line}: ${p.name} size ${size} is now ${live ?? 'not listed'}, but the file says ${data.current_stock || 'new'}. Skipped.`); continue; }
    const value = set ? Number(set) : (live || 0) + Number(add);
    if (exists && value === live) { plan.same += 1; continue; }
    plan.changes.push({ id: p.id, name: p.name, size, expected: live, value });
  }
  return plan;
}

/** Checks changes typed into the on-screen grid before they reach the database. */
export function cleanChanges(input) {
  if (!Array.isArray(input) || !input.length || input.length > MAX_STOCK_ROWS) throw new Error('Nothing to save.');
  return input.map((c) => {
    const ok = /^[0-9a-f-]{36}$/i.test(String(c?.id)) && typeof c.size === 'string' && c.size.trim() && c.size.length <= 12
      && Number.isInteger(c.value) && c.value >= 0 && c.value < 1e6 && (c.expected === null || Number.isInteger(c.expected));
    if (!ok) throw new Error('Enter whole numbers, 0 or more.');
    return { id: c.id, size: c.size, expected: c.expected, value: c.value };
  });
}
