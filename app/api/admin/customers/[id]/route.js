import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError, paymentState } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

export const GET = route(async (req, { params }) => {
  await requireAdmin(req, 'customers');
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new CheckoutError('Customer not found.', 404);
  const customer = must(await db().from('customers').select('*').eq('id', id).maybeSingle());
  if (!customer) throw new CheckoutError('Customer not found.', 404);
  // Every order placed with this email or this phone number, newest first.
  const found = new Map();
  const add = (rows) => (rows || []).forEach((o) => found.set(o.id, o));
  if (customer.email) add(must(await db().from('orders').select('*').ilike('email', String(customer.email).replace(/[\\%_]/g, '\\$&')).order('created_at', { ascending: false }).limit(200)));
  if (customer.phone) add(must(await db().from('orders').select('*').eq('phone', customer.phone).order('created_at', { ascending: false }).limit(200)));
  const orders = [...found.values()].filter((o) => o.status !== 'pending_payment').sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).map((o) => ({
    id: o.id, order_number: o.order_number, created_at: o.created_at, total: o.total, status: o.status, payment_method: o.payment_method, payment: paymentState(o),
    city: o.city, pincode: o.pincode, repeat: Boolean(o.repeat_order), customer_order_no: o.customer_order_no || 1, addressFlag: o.address_check_result === 'flag',
    latitude: o.latitude, longitude: o.longitude, risk: o.risk_verdict || null,
  }));
  const addresses = [...new Map([...found.values()].filter((o) => o.address).map((o) => [`${o.address}|${o.pincode}`, { address: o.address, landmark: o.landmark, city: o.city, state: o.state, pincode: o.pincode }])).values()].slice(0, 5);
  const live = orders.filter((o) => !['cancelled', 'refunded'].includes(o.status));
  const flag = customer.phone ? must(await db().from('risk_flags').select('flag').eq('phone', customer.phone).maybeSingle())?.flag || null : null;
  return json({ riskFlag: flag, customer, orders, addresses, stats: { orders: orders.length, cancelled: orders.length - live.length, spent: live.reduce((t, o) => t + Number(o.total || 0), 0), repeat: orders.filter((o) => o.repeat).length } });
});
