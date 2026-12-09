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
import { checkServiceability, sfxConfig } from '@/lib/shadowfax';
import { evaluateRisk, saveCheckoutRisk } from '@/lib/risk-load';
import { paymentBlock } from '@/lib/order-risk';
import { codFor } from '@/lib/cod-load';
import { googleOn } from '@/lib/google-address';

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
  const t0 = computeTotals({ lines, discount, method, settings: commerce });
  let t = t0;
  // The total the customer saw must match what the server charges.
  if (Number.isFinite(body.expectedTotal) && body.expectedTotal !== t0.total) throw new CheckoutError('Prices or charges changed. Please check the new total.', 409, { totals: t0 });

  const pureCod0 = method === 'cod' && t0.due_now === 0;

  // Address check before anything is claimed. The WhatsApp code below is what verifies the phone for cash on delivery.
  const geo = body.customer || {};
  const check = checkAddress(
    { ...c, method, phoneVerified: pureCod0 ? Boolean(commerce.cod_otp_required) : true, geo: { lat: geo.lat, lon: geo.lon, source: geo.addressSource, googlePin: geo.googlePin } },
    { blockedPins: commerce.blocked_pins, codOffPins: commerce.cod_off_pins, codOnPins: commerce.cod_on_pins },
  );
  if (check.result !== 'block' && sfxConfig().enforce) {
    const c2 = await checkServiceability([c.pincode]);
    if (c2.results[c.pincode]?.serviceable === false) throw new CheckoutError('Please check the highlighted fields.', 422, { fields: { pincode: 'Sorry, we cannot deliver to this PIN code yet.' } });
  }
  if (check.result === 'block') throw new CheckoutError('Please check the highlighted fields.', 422, { fields: check.blocks });
  if (check.result === 'flag' && method === 'cod' && commerce.prepaid_if_flagged) throw new CheckoutError('We could not fully check this address for cash on delivery. Please pay online, or check your address.', 422, { prepaidOnly: true });
  // Cash on delivery by PIN, and order risk, worked out again here: this answer decides, whatever the browser showed.
  const cod = await codFor(c.pincode, commerce);
  const risk = await evaluateRisk({ commerce, customer: c, lines, geo: check.geo, pin: check.entry, ip: clientIp(req), sessionId: String(body.sessionId || ''), cod, safeCode: Boolean(discount?.safe_bundle), googleUnavailable: !googleOn() || Boolean(geo.googleDown), orderValue: t0.subtotal - t0.bundle_discount - t0.discount_amount });
  if (method === 'cod' && risk.token > 0) t = computeTotals({ lines, discount, method, settings: commerce, tokenAmount: risk.token });
  // COD for a PIN where it is not available is refused. So is COD for a Risky checkout unless the advance is part of the order,
  // and a browser that expected a different amount to pay now (for example one that never showed the advance) gets the right figures back.
  const blocked = paymentBlock({ method, cod, totals: t, expectedDue: body.expectedDue, onlineSaving: computeTotals({ lines, discount, method: 'online', settings: commerce }).prepaid_discount });
  if (blocked) throw new CheckoutError(blocked.message, blocked.status, blocked.extra);
  const pureCod = method === 'cod' && t.due_now === 0;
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
      risk_verdict: risk.result?.verdict || null, risk_score: null, risk_version: risk.result ? 2 : null, risk_reasons: risk.result?.reasons || [], risk_mode: risk.mode,
      cod_pin_available: cod.available, cod_pin_source: cod.source,
      token_required: Boolean(t.token_required), token_amount: t.token_required ? t.due_now : 0, ip_hash: risk.ipHash,
      order_number: number, user_id: user?.id || null,
      name: c.name, email: c.email, phone: c.phone, address: c.address, landmark: c.landmark, pincode: c.pincode, city: check.city, state: check.state,
      latitude: check.geo.lat, longitude: check.geo.lon, address_source: check.geo.source, google_pin: check.geo.googlePin || null,
      address_check_result: check.result, address_check_reasons: check.reasons.map((r) => ({ code: r.code, text: r.text, soft: r.soft })),
      items: lines,
      subtotal: t.subtotal, discount_code: discount?.code || null, bundle_discount: t.bundle_discount, discount_amount: t.discount_amount, prepaid_discount: t.prepaid_discount, shipping: t.shipping, cod_fee: t.cod_fee, total: t.total,
      due_now: t.due_now, payment_method: method, status: 'pending_payment', stage: 'placed', stage_times: { placed: new Date().toISOString() },
      session_id: String(body.sessionId || '').slice(0, 64) || null,
    }).select('*').single());

    const sid = String(body.sessionId || '');
    await saveCheckoutRisk(sid, { order_id: order.id, order_number: number, total: t.total, name: c.name, phone: c.phone, email: c.email, address_known: true, ...(risk.result ? { verdict: risk.result.verdict, risk_version: 2, reasons: risk.result.reasons, mode: risk.mode, ip_hash: risk.ipHash, cod_available: cod.available, cod_source: cod.source } : {}), ...(t.token_required ? { token_shown: true, token_amount: t.due_now } : {}) }).catch(() => {});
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
