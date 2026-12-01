import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { coerce } from '@/lib/admin-tables';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  await requireAdmin(req, 'inventory');
  return json({ rows: must(await db().from('products').select('id,name,sku,sizes,low_stock,active,images').order('sort_order')) });
});
export const PATCH = route(async (req) => {
  await requireAdmin(req, 'inventory');
  const b = await readJson(req, 6000);
  const sizes = coerce('sizes', 'sizes', b.sizes);
  // If an order changed the stock while the screen was open, ask staff to reload.
  const current = must(await db().from('products').select('sizes').eq('id', String(b.id)).single());
  const same = (x, y) => JSON.stringify(Object.entries(x || {}).sort()) === JSON.stringify(Object.entries(y || {}).sort());
  if (!same(current.sizes, b.was)) throw new CheckoutError('Stock changed while you were editing. The latest numbers are loaded; make your change again.', 409);
  const row = must(await db().from('products').update({ sizes, low_stock: coerce('low_stock', 'int', b.low_stock) }).eq('id', String(b.id)).select('id,sizes,low_stock').single());
  return json({ row });
});
