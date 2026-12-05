import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { validateCustomer } from '@/lib/validate';
import { computeTotals, CheckoutError } from '@/lib/pricing';
import { loadLines, findDiscount } from '@/lib/checkout';
import { createRazorpayOrder } from '@/lib/razorpay';
import { readOtpToken } from '@/lib/tokens';
import { confirmOrder } from '@/lib/orders';
import { successUrl } from '@/lib/email';
import { currentUser } from '@/lib/supabase-server';
import { checkAddress } from '@/lib/address-check';
import { countPriorOrders, repeatInfo } from '@/lib/repeat-orders';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  await limit('create:' + clientIp(req), 20, 600);
  const body = await readJson(req);
  // A page opened before the address update still sends one address line.
  if (body.customer && body.customer.address !== undefined && body.customer.house === undefined) throw new CheckoutError('The checkout was just updated. Please reload this page and try again.', 409);
  const { data: c, errors, ok } = validateCustomer(body.customer);
  if (!ok) throw new CheckoutError('Please check the highlighted fields.', 422, { fields: errors });
  const method = body.method === 'cod' ? 'cod' : 'online';
  const { commerce } = await getSettings();
  const lines = await loadLines(body.cart);
  const discount = await findDiscount(body.discountCode);
  const t = computeTotals({ lines, discount, method, settings: commerce });
  // The total the customer saw must match what the server charges.
  if (Number.isFinite(body.expectedTotal) && body.expectedTotal !== t.total) throw new CheckoutError('Prices or charges changed. Please check the new total.', 409, { totals: t });

  const pureCod = method === 'cod' && t.due_now === 0;

  // Address check before anything is claimed. The WhatsApp code below is what verifies the phone for cash on delivery.
  const geo = body.customer || {};
  const check = checkAddress(
    { ...c, method, phoneVerified: pureCod ? Boolean(commerce.cod_otp_required) : true, geo: { lat: geo.lat, lon: geo.lon, source: geo.addressSource, googlePin: geo.googlePin } },
    { blockedPins: commerce.blocked_pins, codOffPins: commerce.cod_off_pins, codOnPins: commerce.cod_on_pins },
  );
  if (check.result === 'block') throw new CheckoutError('Please check the highlighted fields.', 422, { fields: check.blocks });
  if (check.result === 'flag' && method === 'cod' && commerce.prepaid_if_flagged) throw new CheckoutError('We could not fully check this address for cash on delivery. Please pay online, or check your address.', 422, { prepaidOnly: true });
  let otp = null;
  if (pureCod && commerce.cod_otp_required) {
    otp = readOtpToken(body.otpToken, c.phone);
    if (!otp) throw new CheckoutError('Confirm your number with the WhatsApp code.', 403, { needOtp: true });
    // Claim the code so one verification places one order.
    const claimed = must(await db().from('otp_codes').update({ consumed_at: new Date().toISOString() }).eq('id', otp.id).eq('phone', c.phone).eq('verified', true).is('consumed_at', null).select('id'));
    if (!claimed.length) throw new CheckoutError('That confirmation was already used. Confirm again.', 403, { needOtp: true });
  }
  if (pureCod) await limit('cod:' + c.phone, 5, 86400, 'Too many cash on delivery orders for this number today. Please pay online.');

  let order;
  try {
    const number = must(await db().rpc('next_order_number', { p_prefix: commerce.order_prefix }));
    const user = await currentUser().catch(() => null);
    const repeat = repeatInfo(await countPriorOrders(db(), c.email, c.phone).catch(() => 0));
    order = must(await db().from('orders').insert({
      ...repeat,
      order_number: number, user_id: user?.id || null,
      name: c.name, email: c.email, phone: c.phone, address: c.address, landmark: c.landmark, pincode: c.pincode, city: check.city, state: check.state,
      latitude: check.geo.lat, longitude: check.geo.lon, address_source: check.geo.source, google_pin: check.geo.googlePin || null,
      address_check_result: check.result, address_check_reasons: check.reasons.map((r) => ({ code: r.code, text: r.text, soft: r.soft })),
      items: lines,
      subtotal: t.subtotal, discount_code: discount?.code || null, bundle_discount: t.bundle_discount, discount_amount: t.discount_amount, prepaid_discount: t.prepaid_discount, shipping: t.shipping, cod_fee: t.cod_fee, total: t.total,
      due_now: t.due_now, payment_method: method, status: 'pending_payment', stage: 'placed', stage_times: { placed: new Date().toISOString() },
      session_id: String(body.sessionId || '').slice(0, 64) || null,
    }).select('*').single());

    if (pureCod) {
      await confirmOrder({ id: order.id, status: 'processing', amountPaid: 0, phoneVerified: Boolean(otp) });
      return json({ done: true, redirect: successUrl(number) });
    }
    const rz = await createRazorpayOrder({ amount: t.due_now, receipt: number, notes: { order_number: number } });
    must(await db().from('orders').update({ razorpay_order_id: rz.id }).eq('id', order.id).select('id'));
    return json({ orderId: order.id, orderNumber: number, razorpayOrderId: rz.id, amount: rz.amount, key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID, totals: t });
  } catch (e) {
    if (otp) await db().from('otp_codes').update({ consumed_at: null }).eq('id', otp.id);
    throw e;
  }
});
