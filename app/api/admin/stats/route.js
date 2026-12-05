import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { rangeFor, eventStats } from '@/lib/stats';
import { fetchAll } from '@/lib/fetch-all';
import { CheckoutError } from '@/lib/pricing';
import { resolveRange, resolveSlice, bucketFor } from '@/lib/ranges';
import { buildDashboard } from '@/lib/dashboard-report';

export const dynamic = 'force-dynamic';
const ORDER_COLS = 'id,order_number,name,created_at,status,stage,total,amount_paid,payment_method,items,session_id,cod_collected_at,due_now';
const FULL_COLS = ORDER_COLS + ',email,phone,city,state,subtotal,discount_code,discount_amount,bundle_discount,prepaid_discount,shipping,cod_fee,stage_times,shipped_at,delivered_at';
const count = async (q) => { const { count: n, error } = await q; if (error) throw new Error(error.message); return n || 0; };

/** Orders for one period, plus visit totals from the database when 007 has been run. */
async function period(from, to, bucket, slice) {
  const a = new Date(from).toISOString(); const b = new Date(to).toISOString();
  const [found, traffic] = await Promise.all([
    fetchAll(() => db().from('orders').select(FULL_COLS).gte('created_at', a).lt('created_at', b).order('created_at').order('id')),
    db().rpc('dashboard_traffic', { p_from: a, p_to: b, p_bucket: bucket, p_hour_from: slice.hourFrom, p_hour_to: slice.hourTo, p_days: slice.days }),
  ]);
  // A missing function means the database file has not been run yet; the sales numbers still work.
  if (traffic.error && !['PGRST202', '42883'].includes(traffic.error.code)) throw new Error(traffic.error.message);
  return { orders: found.rows, capped: found.capped, traffic: traffic.error ? null : traffic.data };
}

async function dashboard(q) {
  let range;
  try { range = resolveRange(q); } catch (e) { throw new CheckoutError(e.message, 422); }
  const slice = resolveSlice(q);
  const bucket = bucketFor(q.bucket, range.from, range.to);
  const spans = [[range.from, range.to], ...(range.compare ? [[range.compare.from, range.compare.to]] : [])];
  const [now, before] = await Promise.all(spans.map(([f, t]) => period(f, t, bucket, slice)));
  // Anyone who bought before a period started counts as a returning customer in it.
  const latestStart = Math.max(...spans.map(([f]) => f));
  const [history, bags, open, products, messages, recent] = await Promise.all([
    fetchAll(() => db().from('orders').select('email,phone,created_at').lt('created_at', new Date(latestStart).toISOString()).in('status', ['paid', 'processing', 'shipped', 'delivered']).order('created_at').order('id'), 100000),
    fetchAll(() => db().from('checkouts').select('value,updated_at,reminder_sent_at,recovered_order_id,session_id').gte('updated_at', new Date(range.from).toISOString()).lt('updated_at', new Date(range.to).toISOString()).order('session_id')),
    fetchAll(() => db().from('orders').select(FULL_COLS).in('status', ['paid', 'processing', 'shipped', 'delivered']).order('created_at').order('id')),
    db().from('products').select('id,name,sizes,low_stock').eq('active', true).order('sort_order').then(must),
    count(db().from('messages').select('id', { count: 'exact', head: true }).eq('status', 'new')),
    db().from('orders').select(ORDER_COLS).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(10).then(must),
  ]);
  return buildDashboard({ range, slice, bucket, now, before, history: history.rows, bags: bags.rows, open: open.rows, products, newMessages: messages, recent, capped: history.capped || bags.capped || open.capped });
}

export const GET = route(async (req) => {
  const p = new URL(req.url).searchParams;
  const view = p.get('view') === 'analytics' ? 'analytics' : 'dashboard';
  await requireAdmin(req, view);
  if (view === 'dashboard') return json(await dashboard(Object.fromEntries(p)));
  const range = rangeFor(p.get('range'));
  const ordersIn = (from, to) => fetchAll(() => db().from('orders').select(ORDER_COLS).gte('created_at', from).lt('created_at', to).order('created_at'));
  const orders = await ordersIn(range.from, range.to);

  if (view === 'analytics') {
    const events = await fetchAll(() => db().from('site_events').select('session_id,visitor_id,type,path,referrer,utm_source,device,city,country,duration,created_at').gte('created_at', range.from).lt('created_at', range.to).order('id'));
    return json({ range, stats: eventStats(events.rows, orders.rows), capped: events.capped });
  }
  throw new CheckoutError('Unknown view.', 404);
});
