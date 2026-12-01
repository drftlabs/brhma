import { db } from '@/lib/supabase-admin';
import { route } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { fetchAll } from '@/lib/fetch-all';
import { orderFilters } from '@/lib/order-filters';
import { ordersCsv } from '@/lib/order-export';
import { csvResponse } from '@/lib/csv-response';
import { localDay } from '@/lib/ranges';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const MAX = 20000;

export const GET = route(async (req) => {
  await requireAdmin(req, 'orders');
  const p = new URL(req.url).searchParams;
  const layout = p.get('layout') === 'items' ? 'items' : 'orders';
  const found = await fetchAll(() => orderFilters(db().from('orders').select('*'), p).order('created_at').order('id'), MAX + 1);
  if (found.rows.length > MAX) throw new CheckoutError(`More than ${MAX} orders match. Choose a shorter date range.`, 422);
  if (!found.rows.length) throw new CheckoutError('No orders match these filters.', 404);
  return csvResponse(`brhma-${layout === 'items' ? 'order-items' : 'orders'}-${localDay(Date.now())}.csv`, ordersCsv(found.rows, layout));
});
