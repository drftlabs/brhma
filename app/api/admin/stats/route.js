import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { rangeFor, orderStats, eventStats, istDay, isSale } from '@/lib/stats';
import { fetchAll } from '@/lib/fetch-all';
import { amountDue, paymentState } from '@/lib/pricing';

export const dynamic = 'force-dynamic';
const ORDER_COLS = 'id,order_number,name,created_at,status,stage,total,amount_paid,payment_method,items,session_id,cod_collected_at';

export const GET = route(async (req) => {
  const p = new URL(req.url).searchParams;
  const view = p.get('view') === 'analytics' ? 'analytics' : 'dashboard';
  await requireAdmin(req, view);
  const range = rangeFor(p.get('range'));
  const ordersIn = (from, to) => fetchAll(() => db().from('orders').select(ORDER_COLS).gte('created_at', from).lt('created_at', to).order('created_at'));
  const orders = await ordersIn(range.from, range.to);

  if (view === 'analytics') {
    const events = await fetchAll(() => db().from('site_events').select('session_id,visitor_id,type,path,referrer,utm_source,device,city,country,duration,created_at').gte('created_at', range.from).lt('created_at', range.to).order('id'));
    return json({ range, stats: eventStats(events.rows, orders.rows), capped: events.capped });
  }

  const previous = await ordersIn(range.previousFrom, range.from);
  const byDay = new Map();
  for (const o of orders.rows.filter(isSale)) byDay.set(istDay(o.created_at), (byDay.get(istDay(o.created_at)) || 0) + o.total);
  const open = await fetchAll(() => db().from('orders').select(ORDER_COLS).in('status', ['paid', 'processing', 'shipped', 'delivered']).order('created_at'));
  const products = must(await db().from('products').select('id,name,sizes,low_stock').eq('active', true).order('sort_order'));
  const low = products.flatMap((x) => Object.entries(x.sizes || {}).filter(([, n]) => Number(n) <= x.low_stock).map(([size, n]) => ({ name: x.name, size, left: Number(n) })));
  const count = async (q) => { const { count: n, error } = await q; if (error) throw new Error(error.message); return n; };
  const hourAgo = new Date(Date.now() - 3600e3).toISOString();
  return json({
    range, stats: orderStats(orders.rows), previous: orderStats(previous.rows), days: [...byDay.entries()],
    toShip: open.rows.filter((o) => ['paid', 'processing'].includes(o.status)).length,
    codToCollect: open.rows.filter((o) => o.payment_method === 'cod').reduce((s, o) => s + amountDue(o), 0),
    low: low.sort((a, b) => a.left - b.left).slice(0, 20), lowCount: low.length,
    newMessages: await count(db().from('messages').select('id', { count: 'exact', head: true }).eq('status', 'new')),
    abandoned: await count(db().from('checkouts').select('session_id', { count: 'exact', head: true }).is('recovered_order_id', null).lt('updated_at', hourAgo).gte('updated_at', range.from).lt('updated_at', range.to)),
    recent: must(await db().from('orders').select(ORDER_COLS).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(8)).map((o) => ({ id: o.id, order_number: o.order_number, name: o.name, total: o.total, status: o.status, payment: paymentState(o), created_at: o.created_at })),
  });
});
