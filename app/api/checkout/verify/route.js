import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { CheckoutError } from '@/lib/pricing';
import { verifyCheckoutSignature } from '@/lib/razorpay';
import { confirmPaid } from '@/lib/orders';
import { successUrl } from '@/lib/email';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  const b = await readJson(req);
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = b;
  if (!oid || !pid || !verifyCheckoutSignature(oid, pid, sig)) throw new CheckoutError('We could not verify this payment. If money was taken, we will confirm your order automatically or refund it.', 400);
  const order = must(await db().from('orders').select('*').eq('razorpay_order_id', oid).maybeSingle());
  if (!order) throw new CheckoutError('Order not found.', 404);
  const { order: fresh } = await confirmPaid(order, pid);
  return json({ ok: true, redirect: successUrl(fresh.order_number) });
});
