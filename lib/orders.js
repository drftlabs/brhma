import { db, must } from './supabase-admin';
import { emailOrderConfirmed } from './email';
import { notifyOrderPlaced } from './notify';

/** Used by browser verification, the webhook and COD. Emails go out only for the call that actually confirmed. */
export async function confirmOrder({ id, status, amountPaid, paymentId = null, phoneVerified = false }) {
  const changed = must(await db().rpc('confirm_order', { p_id: id, p_status: status, p_amount_paid: amountPaid, p_payment_id: paymentId, p_phone_verified: phoneVerified }));
  const order = must(await db().from('orders').select('*').eq('id', id).single());
  if (changed) await Promise.allSettled([emailOrderConfirmed(order), notifyOrderPlaced(order)]);
  return { changed, order };
}
/** Applies a verified Razorpay payment to a pending order. */
export function confirmPaid(order, paymentId) {
  return confirmOrder({ id: order.id, status: order.payment_method === 'online' ? 'paid' : 'processing', amountPaid: order.due_now, paymentId });
}
