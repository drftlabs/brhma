import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { paymentState, amountDue } from '@/lib/pricing';
import { orderFilters } from '@/lib/order-filters';

export const dynamic = 'force-dynamic';
const SIZE = 30;

export const GET = route(async (req) => {
  await requireAdmin(req, 'orders');
  const p = new URL(req.url).searchParams;
  const page = Math.max(0, Number(p.get('page')) || 0);
  let q = db().from('orders').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1);
  q = orderFilters(q, p);
  const { data, error, count } = await q;
  if (error) throw new Error(error.message);
  return json({ rows: data.map((o) => ({ id: o.id, risk: o.risk_verdict || null, riskOld: o.risk_verdict ? o.risk_version !== 2 : false, token: o.token_required ? (o.status !== 'pending_payment' && o.amount_paid >= o.token_amount ? 'paid' : 'unpaid') : 'none', refundDue: Boolean(o.token_refund_due), repeat: Boolean(o.repeat_order), customer_order_no: o.customer_order_no || 1, order_number: o.order_number, created_at: o.created_at, name: o.name, city: o.city, phone: o.phone, total: o.total, status: o.status, stage: o.stage, payment: paymentState(o), due: amountDue(o), items: o.items.reduce((s, i) => s + i.qty, 0), flag: /SHORTFALL/.test(o.notes || ''), addressFlag: o.address_check_result === 'flag', edited: Boolean(o.edited_at), edited_at: o.edited_at })), count, pageSize: SIZE });
});
