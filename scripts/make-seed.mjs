// Rebuilds supabase/migrations/004_seed.sql from lib/. Run: node scripts/make-seed.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const load = async (f) => import('data:text/javascript,' + encodeURIComponent(read(f)));
const { DEFAULT_SETTINGS } = await load('lib/settings-defaults.js');
const { DEFAULT_POLICIES } = await load('lib/policies.js');
const products = JSON.parse(read('lib/seed-products.json'));
const blocks = [['scale', 'Big words (scroll zoom)'], ['tatva', 'Panch Tatva banner'], ['five', 'Five elements scroll'], ['gallery', 'Photo gallery'], ['rail', 'Product row'], ['fit', 'Fit and fabric notes'], ['closing', 'Closing line']];
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (a) => (a.length ? `array[${a.map(q).join(',')}]` : "'{}'") + '::text[]';
const j = (o) => q(JSON.stringify(o)) + '::jsonb';
let sql = `-- Starter content. Safe to run more than once: it never overwrites your edits.
-- Stock starts at 0. Set real stock in Admin > Inventory.
`;
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) sql += `insert into site_settings (key, value) values (${q(k)}, ${j(v)}) on conflict (key) do nothing;\n`;
sql += `insert into collections (name, slug, description, sort_order) values ('Drop 01: Elements', 'drop-01', 'Five elements. One you.', 1) on conflict (slug) do nothing;\n`;
sql += `insert into tags (name, slug) values ('Drop 01', 'drop-01') on conflict (slug) do nothing;\n`;
for (const p of products) {
  sql += `insert into products (name, slug, sku, price, sort_order, description, details, images, extra_images, sizes, colors, tags, content, collection_id, featured)
values (${q(p.name)}, ${q(p.slug)}, ${q(p.sku)}, ${p.price}, ${p.sort_order}, ${q(p.description)}, ${arr(p.details)}, ${arr(p.images)}, ${arr(p.extra_images)}, ${j(p.sizes)}, ${arr(p.colors)}, ${arr(p.tags)}, ${j(p.content)}, (select id from collections where slug = 'drop-01'), true)
on conflict (slug) do nothing;\n`;
}
blocks.forEach(([k, l], i) => { sql += `insert into blocks (key, label, sort_order) values (${q(k)}, ${q(l)}, ${i + 1}) on conflict (key) do nothing;\n`; });
sql += `-- Default legal pages. Rows left with an empty body use the text built into the website,\n-- so updates to the built-in text keep flowing until you edit a page in Admin > Legal pages.\n`;
for (const p of DEFAULT_POLICIES) sql += `insert into pages (slug, title, body) values (${q(p.slug)}, ${q(p.title)}, '') on conflict (slug) do nothing;\n`;
writeFileSync(new URL('../supabase/migrations/004_seed.sql', import.meta.url), sql);
console.log('004_seed.sql written:', sql.length, 'characters');
