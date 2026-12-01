import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { verifyWebhookSignature } from '@/lib/razorpay';
import { confirmPaid } from '@/lib/orders';

export const dynamic = 'force-dynamic';

// Subscribe to payment.captured and order.paid. Repeated deliveries are harmless.
export const POST = route(async (req) => {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature'))) return json({ error: 'Bad signature' }, 400);
  const evt = JSON.parse(raw);
  if (!['payment.captured', 'order.paid'].includes(evt.event)) return json({ ignored: true });
  const payment = evt.payload?.payment?.entity;
  const rzOrder = payment?.order_id || evt.payload?.order?.entity?.id;
  if (!rzOrder || !payment?.id) return json({ ignored: true });
  const order = must(await db().from('orders').select('*').eq('razorpay_order_id', rzOrder).maybeSingle());
  if (!order) return json({ ignored: true });
  if (payment.amount !== order.due_now * 100 || payment.currency !== 'INR') {
    await db().from('orders').update({ notes: `${order.notes || ''} PAYMENT AMOUNT MISMATCH (${payment.id}). Check in Razorpay.`.trim() }).eq('id', order.id);
    return json({ ignored: true });
  }
  if (order.status === 'cancelled') {
    await db().from('orders').update({ notes: `${order.notes || ''} Payment ${payment.id} arrived after cancellation. Refund it.`.trim() }).eq('id', order.id);
    return json({ ok: true });
  }
  const { changed } = await confirmPaid(order, payment.id);
  return json({ ok: true, changed });
});
