import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { paymentState, amountDue } from '@/lib/pricing';

export const dynamic = 'force-dynamic';
const SIZE = 30;

export const GET = route(async (req) => {
  await requireAdmin(req, 'orders');
  const p = new URL(req.url).searchParams;
  const page = Math.max(0, Number(p.get('page')) || 0);
  let q = db().from('orders').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1);
  const status = p.get('status');
  if (status && status !== 'all') q = q.eq('status', status); else if (!status) q = q.neq('status', 'pending_payment');
  // Search text is reduced to safe characters before it goes into the filter.
  const term = String(p.get('q') || '').replace(/[^\p{L}\p{N}@._+ -]/gu, '').trim().slice(0, 60);
  if (term) q = q.or(['order_number', 'name', 'email', 'phone'].map((c) => `${c}.ilike."%${term}%"`).join(','));
  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  return json({ rows: data.map((o) => ({ id: o.id, order_number: o.order_number, created_at: o.created_at, name: o.name, city: o.city, phone: o.phone, total: o.total, status: o.status, stage: o.stage, payment: paymentState(o), due: amountDue(o), items: o.items.reduce((s, i) => s + i.qty, 0), flag: /SHORTFALL/.test(o.notes || '') })), count, pageSize: SIZE });
});
