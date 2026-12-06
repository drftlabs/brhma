// Writes supabase/migrations/016_oversized_tees.sql from lib/seed-products.json. Run: node scripts/make-oversized-migration.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const products = JSON.parse(readFileSync(new URL('../lib/seed-products.json', import.meta.url), 'utf8'));
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (a) => (a.length ? `array[${a.map(q).join(',')}]` : "'{}'") + '::text[]';
const j = (o) => q(JSON.stringify(o)) + '::jsonb';
const colId = (slug) => `(select id from collections where slug = ${q(slug)})`;
let sql = `-- Drop 01 oversized tees: a second tee for every element (flat DTF print, colour pocket and sleeve). They sit in the T-shirts collection next to the heavyweight tees.
-- Safe to run more than once: products are never overwritten, so edits made in Admin are kept.
-- Stock starts at 0 for every size. Set real stock in Admin > Inventory before the drop.
-- The combo rules live in the website code (a tee and its cargo joggers, 20% off the pair), so no other database change is needed.
insert into collections (name, slug, description, sort_order) values ('T-shirts', 't-shirts', 'Ten tees, two for each element.', 4) on conflict (slug) do nothing;
update collections set description = 'Ten tees, two for each element: heavyweight puff print and oversized flat print.' where slug = 't-shirts' and description = 'Five heavyweight puff-print tees. One for each element.';
`;
for (const p of products.filter((x) => x.content.batch === 'oversized')) {
  sql += `insert into products (name, slug, sku, price, sort_order, description, details, images, extra_images, sizes, colors, tags, content, collection_id, collection_ids, featured)
values (${q(p.name)}, ${q(p.slug)}, ${q(p.sku)}, ${p.price}, ${p.sort_order}, ${q(p.description)}, ${arr(p.details)}, ${arr(p.images)}, ${arr(p.extra_images)}, ${j(p.sizes)}, ${arr(p.colors)}, ${arr(p.tags)}, ${j(p.content)}, ${colId('drop-01')}, array[${colId('drop-01')}, ${colId('t-shirts')}], true)
on conflict (slug) do nothing;\n`;
}
writeFileSync(new URL('../supabase/migrations/016_oversized_tees.sql', import.meta.url), sql);
console.log('016 written', sql.length);
