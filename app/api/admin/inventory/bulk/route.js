import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { exportStock, planStock, cleanChanges } from '@/lib/bulk-stock';
import { csvResponse } from '@/lib/csv-response';
import { localDay } from '@/lib/ranges';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const load = async () => must(await db().from('products').select('id,name,slug,sku,sizes').order('sort_order').limit(1000));

export const GET = route(async (req) => {
  await requireAdmin(req, 'inventory');
  return csvResponse(`brhma-stock-${localDay(Date.now())}.csv`, exportStock(await load()));
});

/** Send {csv} to preview a file, {csv, apply:true} to save it, or {changes} from the on-screen grid. */
export const POST = route(async (req) => {
  await requireAdmin(req, 'inventory');
  const body = await readJson(req, 600000);
  const products = await load();
  const names = new Map(products.map((p) => [p.id, p.name]));
  let changes; let plan = null;
  try {
    if (typeof body.csv === 'string') {
      plan = planStock(body.csv, products);
      if (body.apply !== true) return json({ preview: plan });
      changes = plan.changes.map(({ id, size, expected, value }) => ({ id, size, expected, value }));
    } else changes = cleanChanges(body.changes);
  } catch (e) { throw new CheckoutError(e.message, 422); }
  if (!changes.length) return json({ preview: plan, result: { applied: 0, skipped: [] } });
  // The database checks each number again while the product row is locked.
  const { data, error } = await db().rpc('bulk_set_stock', { p_changes: changes });
  if (error) {
    if (['PGRST202', '42883'].includes(error.code)) throw new CheckoutError('Run supabase/migrations/007_admin_tools.sql in Supabase first, then try again.', 503);
    throw new Error(error.message);
  }
  return json({ preview: plan, result: { applied: data.applied, skipped: data.skipped.map((s) => `${names.get(s.id) || 'Product'} size ${s.size}: stock is now ${s.now ?? 'not listed'}, so it was not changed.`) } });
});
