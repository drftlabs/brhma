import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError, paymentState, amountDue } from '@/lib/pricing';
import { planAction } from '@/lib/order-actions';
import { sendAddressConfirm } from '@/lib/whatsapp';
import { visitorsForSessions } from '@/lib/visitors-load';
import { emailShipped, emailDelivered, emailCancelled } from '@/lib/email';

export const dynamic = 'force-dynamic';

async function load(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new CheckoutError('Order not found.', 404);
  const o = must(await db().from('orders').select('*').eq('id', id).maybeSingle());
  if (!o) throw new CheckoutError('Order not found.', 404);
  return o;
}
const view = (o) => ({ ...o, payment: paymentState(o), due: amountDue(o) });

export const GET = route(async (req, { params }) => {
  const admin = await requireAdmin(req, 'orders');
  const o = await load((await params).id);
  const whatsapp = must(await db().from('whatsapp_events').select('status,error_code,error_text,created_at').eq('phone', o.phone).order('created_at', { ascending: false }).limit(10));
  const visitor = o.session_id ? (await visitorsForSessions([o.session_id]).catch(() => new Map())).get(o.session_id) || null : null;
  return json({ order: view(o), whatsapp, visitor, canDelete: admin.perms.includes('orders_delete') });
});

export const PATCH = route(async (req, { params }) => {
  await requireAdmin(req, 'orders');
  const o = await load((await params).id);
  const body = await readJson(req, 8000);
  if (body.action === 'cancel') {
    const reason = String(body.reason || '').trim().slice(0, 300);
    const done = must(await db().rpc('cancel_order', { p_id: o.id, p_reason: reason }));
    if (!done) throw new CheckoutError('This order can no longer be cancelled.', 409);
    const fresh = await load(o.id);
    const sent = o.status === 'pending_payment' ? false : await emailCancelled(fresh);
    return json({ order: view(fresh), emailed: sent });
  }
  if (body.action === 'confirm_address') {
    if (['cancelled', 'refunded', 'delivered'].includes(o.status)) throw new CheckoutError('This order is closed.', 409);
    await sendAddressConfirm(o.phone, { name: o.name, orderNumber: o.order_number, address: `${o.address}, near ${o.landmark}, ${o.city}, ${o.state} ${o.pincode}` });
    const rows = must(await db().from('orders').update({ address_confirm_sent_at: new Date().toISOString() }).eq('id', o.id).select('*'));
    return json({ order: view(rows[0]), emailed: null, whatsappSent: true });
  }
  const plan = planAction(o, body.action, body);
  // Only apply if nobody changed the status while this screen was open.
  const rows = must(await db().from('orders').update(plan.changes).eq('id', o.id).eq('status', o.status).select('*'));
  if (!rows.length) throw new CheckoutError('This order just changed. Reload and try again.', 409);
  let emailed = null;
  if (plan.email === 'shipped') emailed = await emailShipped(rows[0]);
  if (plan.email === 'delivered') emailed = await emailDelivered(rows[0]);
  return json({ order: view(rows[0]), emailed });
});

export const DELETE = route(async (req, { params }) => {
  await requireAdmin(req, 'orders_delete');
  const o = await load((await params).id);
  if (new URL(req.url).searchParams.get('confirm') !== o.order_number) throw new CheckoutError('Type the order number exactly to delete it.');
  // Give stock back first if this order is still holding it.
  if (o.stock_deducted && !['delivered', 'shipped', 'refunded'].includes(o.status)) await db().rpc('cancel_order', { p_id: o.id, p_reason: 'Deleted by staff' });
  must(await db().from('orders').delete().eq('id', o.id).select('id'));
  return json({ ok: true });
});
