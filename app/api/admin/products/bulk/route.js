import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { exportProducts, productTemplate, planProducts } from '@/lib/bulk-products';
import { csvResponse } from '@/lib/csv-response';
import { localDay } from '@/lib/ranges';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const load = async () => ({
  products: must(await db().from('products').select('*').order('sort_order').limit(1000)),
  collections: must(await db().from('collections').select('id,slug,name').limit(1000)),
});

export const GET = route(async (req) => {
  await requireAdmin(req, 'products');
  if (new URL(req.url).searchParams.get('file') === 'template') return csvResponse('brhma-product-template.csv', productTemplate());
  const { products, collections } = await load();
  return csvResponse(`brhma-products-${localDay(Date.now())}.csv`, exportProducts(products, collections));
});

/** apply=false only shows what would change. apply=true reads the file again against the latest products, then saves. */
export const POST = route(async (req) => {
  await requireAdmin(req, 'products');
  const body = await readJson(req, 1500000);
  const { products, collections } = await load();
  let plan;
  try { plan = planProducts(body.csv, products, collections); } catch (e) { throw new CheckoutError(e.message, 422); }
  const preview = {
    create: plan.create.map(({ line, slug, name, row }) => ({ line, slug, name, visible: row.active, price: row.price })),
    update: plan.update.map(({ line, slug, name, changes }) => ({ line, slug, name, changes })),
    same: plan.same, errors: plan.errors, warnings: plan.warnings, ignored: plan.ignored,
  };
  if (body.apply !== true) return json({ preview });
  const failed = []; let created = 0; let updated = 0;
  const jobs = [
    ...plan.create.map((x) => async () => { const { error } = await db().from('products').insert(x.row); if (error) failed.push(`Row ${x.line}: ${error.code === '23505' ? 'that web name is already used.' : 'could not be saved.'}`); else created += 1; }),
    // Updates never contain sizes, so stock sold while this runs is safe.
    ...plan.update.map((x) => async () => { const { error } = await db().from('products').update(x.row).eq('id', x.id); if (error) { console.error(error); failed.push(`Row ${x.line}: could not be saved.`); } else updated += 1; }),
  ];
  for (let i = 0; i < jobs.length; i += 8) await Promise.all(jobs.slice(i, i + 8).map((job) => job()));
  return json({ preview, result: { created, updated, failed } });
});
