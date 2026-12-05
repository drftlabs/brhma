import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

/** Small and cheap: the admin menu asks this once a minute. Counts orders the customer edited that staff have not opened yet. */
export const GET = route(async (req) => {
  await requireAdmin(req, 'orders');
  const rows = must(await db().from('order_edits').select('order_id,created_at,orders(order_number)').is('seen_at', null).order('created_at', { ascending: false }).limit(100));
  const seen = new Set(); const latest = [];
  for (const r of rows) { if (seen.has(r.order_id)) continue; seen.add(r.order_id); if (latest.length < 5) latest.push({ id: r.order_id, order_number: r.orders?.order_number || '', at: r.created_at }); }
  return json({ editedOrders: seen.size, latest });
});
