// Writes supabase/migrations/013_tees.sql from lib/seed-products.json. Run: node scripts/make-tee-migration.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const products = JSON.parse(readFileSync(new URL('../lib/seed-products.json', import.meta.url), 'utf8'));
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (a) => (a.length ? `array[${a.map(q).join(',')}]` : "'{}'") + '::text[]';
const j = (o) => q(JSON.stringify(o)) + '::jsonb';
const colId = (slug) => `(select id from collections where slug = ${q(slug)})`;
let sql = `-- Drop 01 heavyweight tees (puff print) and the T-shirts collection. A tee also forms an element combo with its cargo jogger (20% off the pair).
-- Safe to run more than once: products are never overwritten, so edits made in Admin are kept.
-- Stock for the tees starts at 0 for every size. Set real stock in Admin > Inventory before the drop.
-- The combo rules live in the website code, so no other database change is needed.
insert into collections (name, slug, description, sort_order) values ('T-shirts', 't-shirts', 'Five heavyweight puff-print tees. One for each element.', 4) on conflict (slug) do nothing;
`;
for (const p of products.filter((x) => x.content.line === 'tee' && x.content.batch !== 'oversized')) {
  sql += `insert into products (name, slug, sku, price, sort_order, description, details, images, extra_images, sizes, colors, tags, content, collection_id, collection_ids, featured)
values (${q(p.name)}, ${q(p.slug)}, ${q(p.sku)}, ${p.price}, ${p.sort_order}, ${q(p.description)}, ${arr(p.details)}, ${arr(p.images)}, ${arr(p.extra_images)}, ${j(p.sizes)}, ${arr(p.colors)}, ${arr(p.tags)}, ${j(p.content)}, ${colId('drop-01')}, array[${colId('drop-01')}, ${colId('t-shirts')}], true)
on conflict (slug) do nothing;\n`;
}
sql += `-- Only the names shown in Admin > Home sections change; position and visibility stay as set.
update blocks set label = 'Hoodies, t-shirts and cargos' where key = 'pair' and label = 'Hoodies and cargos';
update blocks set label = 'Five elements scroll (hoodies, t-shirts, then cargos)' where key = 'five' and label like 'Five elements scroll%' and label not like '%t-shirts%';
`;
writeFileSync(new URL('../supabase/migrations/013_tees.sql', import.meta.url), sql);
console.log('013 written', sql.length);
