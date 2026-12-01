// Product spreadsheet rules. Pure code, so it can be tested without a database.
import { cleanRow, TABLES } from './admin-tables';
import { csvObjects, toCsv } from './csv';
import { slugify } from './format';

export const MAX_PRODUCT_ROWS = 500;
const CLEAR = '[clear]';
const LISTS = ['details', 'images', 'extra_images', 'colors', 'tags'];
const BOOLS = ['active', 'featured'];
const INTS = ['price', 'compare_price', 'low_stock', 'sort_order'];
const TEXTS = ['name', 'sku', 'description'];
// Spreadsheet column -> key inside the product's story fields.
const STORY = { element: 'element', element_hindi: 'hindi', buy_button_colour: 'pocket', limited_drop_line: 'edition', drop_number: 'no', tagline: 'tagline', line_under_price: 'tagline2', hindi_tagline: 'hindi_tagline', pocket_words: 'slogan', home_line: 'intro', accent_colour: 'accent', photo_background: 'tint', fabric: 'fabric', care: 'care' };

export const PRODUCT_COLUMNS = ['slug', 'name', 'sku', 'price', 'compare_price', 'description', ...LISTS, 'collection', ...BOOLS, 'low_stock', 'sort_order', 'new_product_sizes', ...Object.keys(STORY)];

export function exportProducts(products, collections = []) {
  const byId = new Map(collections.map((c) => [c.id, c.slug]));
  const rows = products.map((p) => ({
    ...Object.fromEntries([...TEXTS, ...INTS, 'slug'].map((k) => [k, p[k] ?? ''])),
    ...Object.fromEntries(LISTS.map((k) => [k, (p[k] || []).join(' | ')])),
    ...Object.fromEntries(BOOLS.map((k) => [k, p[k] ? 'yes' : 'no'])),
    ...Object.fromEntries(Object.entries(STORY).map(([col, k]) => [col, p.content?.[k] ?? ''])),
    collection: byId.get(p.collection_id) || '', new_product_sizes: '',
  }));
  return toCsv(PRODUCT_COLUMNS.map((c) => [c, c]), rows);
}
export function productTemplate() {
  const example = { slug: 'my-new-product', name: 'My new product', price: 3100, details: 'Fit: write it here | Fabric: write it here', images: 'https://link-to-front-photo.jpg', extra_images: 'https://link-2.jpg | https://link-3.jpg', active: 'no', new_product_sizes: '30:0 | 32:0 | 34:0 | 36:0 | 38:0' };
  return toCsv(PRODUCT_COLUMNS.map((c) => [c, c]), [example]);
}

const list = (v) => v.split('|').map((x) => x.trim()).filter(Boolean);
function yesNo(col, v) {
  if (/^(yes|y|true|1)$/i.test(v)) return true;
  if (/^(no|n|false|0)$/i.test(v)) return false;
  throw new Error(`${col}: write yes or no.`);
}
function number(col, v) {
  const clean = v.replace(/[₹,\s]/g, '');
  if (!/^\d+$/.test(clean)) throw new Error(`${col.replace(/_/g, ' ')}: use a whole number, 0 or more.`);
  return Number(clean);
}
export function parseSizes(v) {
  const out = {};
  for (const part of v.split(/[|;]/).map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(/^([\w. -]{1,12}?)\s*:\s*(\d{1,6})$/);
    if (!m) throw new Error('new_product_sizes: write size:stock, for example 30:5 | 32:8');
    out[m[1]] = Number(m[2]);
  }
  return out;
}
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const show = (v) => { const s = Array.isArray(v) ? v.join(' | ') : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v ?? ''); return s.length > 70 ? s.slice(0, 67) + '…' : s || '(empty)'; };

/**
 * Compares a spreadsheet with the products. An empty cell leaves the value as it is; "[clear]" empties it.
 * Stock of an existing product is never changed here.
 */
export function planProducts(text, products, collections = []) {
  const { columns, rows } = csvObjects(text);
  if (!columns.includes('slug') && !columns.includes('name')) throw new Error('The first row must have column names, including slug or name. Download the template to see them.');
  if (!rows.length) throw new Error('The file has no product rows.');
  if (rows.length > MAX_PRODUCT_ROWS) throw new Error(`Upload ${MAX_PRODUCT_ROWS} products or fewer at a time.`);
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const collectionIds = new Map(collections.map((c) => [c.slug, c.id]));
  const seen = new Set();
  const plan = { create: [], update: [], same: 0, errors: [], warnings: [], ignored: columns.filter((c) => c && !PRODUCT_COLUMNS.includes(c)) };
  for (const { line, data } of rows) {
    try {
      const slug = slugify(data.slug || data.name);
      if (!slug) throw new Error('Fill in slug or name.');
      if (seen.has(slug)) throw new Error(`"${slug}" appears twice in this file.`);
      seen.add(slug);
      const old = bySlug.get(slug);
      if (old && !data.slug) throw new Error(`A product with the web name "${slug}" already exists. To edit it, put that in the slug column.`);
      const input = {}; const story = {};
      for (const [col, value] of Object.entries(data)) {
        if (value === '' || col === 'slug') continue;
        const clear = value.toLowerCase() === CLEAR;
        if (TEXTS.includes(col)) { if (clear && col === 'name') throw new Error('name cannot be cleared.'); input[col] = clear ? '' : value; }
        else if (LISTS.includes(col)) input[col] = clear ? [] : list(value);
        else if (BOOLS.includes(col)) input[col] = yesNo(col, value);
        else if (INTS.includes(col)) { if (clear && col !== 'compare_price') throw new Error(`${col} cannot be cleared.`); input[col] = clear ? '' : number(col, value); }
        else if (col === 'collection') {
          if (clear) input.collection_id = '';
          else { const id = collectionIds.get(slugify(value)); if (!id) throw new Error(`collection "${value}" does not exist.`); input.collection_id = id; }
        } else if (col in STORY) story[STORY[col]] = clear ? '' : value;
      }
      // Excel's plain "CSV" turns Hindi into question marks. Stop that from overwriting real text.
      for (const [k, v] of Object.entries(story)) if (/\?{2,}/.test(v) && /[^\u0000-\u024F\u2000-\u20CF]/.test(old?.content?.[k] || '')) throw new Error('Hindi text has become “??”. Save the file as “CSV UTF-8” and upload again.');
      const clearedCollection = input.collection_id === '';
      if (clearedCollection) delete input.collection_id;
      if (old) {
        const row = cleanRow(TABLES.products, input, { create: false });
        if (clearedCollection) row.collection_id = null;
        const merged = { ...(old.content || {}), ...story };
        if (Object.keys(story).some((k) => !same(old.content?.[k] ?? '', story[k]))) row.content = merged;
        const changes = [];
        for (const k of Object.keys(row)) {
          const before = old[k] ?? (k === 'sku' || k === 'description' ? '' : null);
          // Descriptions saved with Windows line endings still count as unchanged.
          const norm = (v) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim() : v);
          if (k === 'content') for (const s of Object.keys(story)) { if (!same(old.content?.[s] ?? '', story[s])) changes.push({ field: Object.keys(STORY).find((c) => STORY[c] === s), from: show(old.content?.[s]), to: show(story[s]) }); }
          else if (same(norm(before), norm(row[k]))) delete row[k];
          else changes.push({ field: k === 'collection_id' ? 'collection' : k, from: show(before), to: show(row[k]) });
        }
        if (data.new_product_sizes) plan.warnings.push(`Row ${line}: new_product_sizes is ignored for existing products. Change stock in Inventory.`);
        if (!changes.length) plan.same += 1;
        else plan.update.push({ line, slug, name: old.name, id: old.id, row, changes });
      } else {
        if (!data.name) throw new Error('A new product needs a name.');
        if (!data.price) throw new Error('A new product needs a price.');
        const sizes = parseSizes(data.new_product_sizes || '');
        if (!Object.keys(sizes).length) throw new Error('A new product needs new_product_sizes, for example 30:0 | 32:0');
        const row = cleanRow(TABLES.products, { active: false, ...input, slug, sizes, content: story }, { create: true });
        plan.create.push({ line, slug, name: row.name, row });
      }
    } catch (e) { plan.errors.push(`Row ${line}: ${e.message}`); }
  }
  return plan;
}
