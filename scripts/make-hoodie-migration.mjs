// Writes supabase/migrations/012_hoodies_and_bundles.sql from lib/seed-products.json. Run: node scripts/make-hoodie-migration.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const products = JSON.parse(read('lib/seed-products.json'));
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const arr = (a) => (a.length ? `array[${a.map(q).join(',')}]` : "'{}'") + '::text[]';
const j = (o) => q(JSON.stringify(o)) + '::jsonb';
const colId = (slug) => `(select id from collections where slug = ${q(slug)})`;
let sql = `-- Drop 01 hoodies, the Hoodies / Cargos collections and the element combo (20% off a matching hoodie and cargo jogger).
-- Safe to run more than once: products are never overwritten, so edits made in Admin are kept.
-- Stock for the hoodies starts at 0 for every size. Set real stock in Admin > Inventory before the drop.
insert into collections (name, slug, description, sort_order) values ('Hoodies', 'hoodies', 'Five pocket hoodies. One for each element.', 2) on conflict (slug) do nothing;
insert into collections (name, slug, description, sort_order) values ('Cargos', 'cargo-joggers', 'Five cargo joggers. One for each element.', 3) on conflict (slug) do nothing;
`;
for (const p of products.filter((x) => x.content.line === 'hoodie')) {
  sql += `insert into products (name, slug, sku, price, sort_order, description, details, images, extra_images, sizes, colors, tags, content, collection_id, collection_ids, featured)
values (${q(p.name)}, ${q(p.slug)}, ${q(p.sku)}, ${p.price}, ${p.sort_order}, ${q(p.description)}, ${arr(p.details)}, ${arr(p.images)}, ${arr(p.extra_images)}, ${j(p.sizes)}, ${arr(p.colors)}, ${arr(p.tags)}, ${j(p.content)}, ${colId('drop-01')}, array[${colId('drop-01')}, ${colId('hoodies')}], true)
on conflict (slug) do nothing;\n`;
}
sql += `-- Tell each existing cargo jogger which hoodie goes with it, and list it under Cargos.\n`;
for (const p of products.filter((x) => x.content.line === 'jogger')) {
  sql += `update products set name = ${q(p.name)} where slug = ${q(p.slug)} and name = ${q(p.name.replace(/ Cargo Joggers$/, ''))};\n`;
  sql += `update products set content = coalesce(content, '{}'::jsonb) || ${j({ line: 'jogger', pair: p.content.pair })}, collection_ids = (select array(select distinct unnest(collection_ids || ${colId('cargo-joggers')}))) where slug = ${q(p.slug)};\n`;
}
sql += `
-- A new home page section (the Hoodies | Cargos split) goes in right before the five-elements scroll. It can be hidden or moved in Admin > Home sections.
do $$
declare at_five int;
begin
  if not exists (select 1 from blocks where key = 'pair') then
    select sort_order into at_five from blocks where key = 'five';
    if at_five is null then at_five = 3; end if;
    update blocks set sort_order = sort_order + 1 where sort_order >= at_five;
    insert into blocks (key, label, sort_order) values ('pair', 'Hoodies and cargos', at_five);
  end if;
end $$;
`;
const fn = read('supabase/migrations/011_whatsapp_notifications.sql').match(/create or replace function edit_order[\s\S]*?end \$\$;/)[0]
  .replace("discount_amount = (p_patch->>'discount_amount')::int,", "discount_amount = (p_patch->>'discount_amount')::int, bundle_discount = coalesce((p_patch->>'bundle_discount')::int, 0),");
if (!fn.includes('bundle_discount')) throw new Error('edit_order patch did not apply');
sql += `
-- The element combo discount is saved on its own line of the order.
alter table orders add column if not exists bundle_discount integer not null default 0;

${fn}
revoke all on function edit_order(uuid, jsonb, jsonb, jsonb, int) from public, anon, authenticated;
grant execute on function edit_order(uuid, jsonb, jsonb, jsonb, int) to service_role;
`;
writeFileSync(new URL('../supabase/migrations/012_hoodies_and_bundles.sql', import.meta.url), sql);
console.log('012 written', sql.length);
