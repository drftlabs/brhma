// Razorpay over plain fetch. Card data never reaches this server.
import { hmacHex, safeEqual } from './tokens';
import { CheckoutError } from './pricing';

export async function createRazorpayOrder({ amount, receipt, notes }) {
  const id = process.env.RAZORPAY_KEY_ID; const key = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !key) throw new CheckoutError('Online payment is not set up yet.', 503);
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST', cache: 'no-store',
    headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + key).toString('base64'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: amount * 100, currency: 'INR', receipt, notes, payment_capture: 1 }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { console.error('Razorpay order error', res.status, data?.error); throw new CheckoutError('The payment service did not respond. Please try again.', 502); }
  return data;
}
export const verifyCheckoutSignature = (orderId, paymentId, signature) =>
  Boolean(process.env.RAZORPAY_KEY_SECRET) && safeEqual(signature, hmacHex(process.env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`));
export const verifyWebhookSignature = (rawBody, signature) =>
  Boolean(process.env.RAZORPAY_WEBHOOK_SECRET) && safeEqual(signature, hmacHex(process.env.RAZORPAY_WEBHOOK_SECRET, rawBody));
