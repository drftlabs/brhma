import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { readOrderLink } from '@/lib/tokens';
import { getSettings } from '@/lib/settings';
import { CheckoutError } from '@/lib/pricing';
import { publicOrder } from '@/lib/public-order';
import { editState, planOrderEdit, productsWithOwnStock } from '@/lib/order-edit';
import { checkAddress } from '@/lib/address-check';
import { isPin } from '@/lib/validate';
import { emailOrderEdited } from '@/lib/email';

export const dynamic = 'force-dynamic';
const PRODUCT_COLUMNS = 'id,slug,name,price,images,sizes,colors,active,content';
const text = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

async function loadOrder(token) {
  const id = readOrderLink(token);
  if (!id) throw new CheckoutError('This link is not valid. Use the link from your WhatsApp message, or track your order with your order number.', 404);
  const o = must(await db().from('orders').select('*').eq('id', id).maybeSingle());
  if (!o || o.status === 'pending_payment') throw new CheckoutError('This order was not found.', 404);
  return o;
}
const splitAddress = (a) => { const i = String(a).indexOf(','); return i < 0 ? { house: a, area: '' } : { house: a.slice(0, i).trim(), area: a.slice(i + 1).trim() }; };

export const GET = route(async (req, { params }) => {
  await limit('olink:' + clientIp(req), 60, 600);
  const o = await loadOrder((await params).token);
  const state = editState(o);
  let catalogue = [];
  if (state.editable) {
    const products = must(await db().from('products').select(PRODUCT_COLUMNS).eq('active', true).order('created_at', { ascending: true }).limit(60));
    catalogue = productsWithOwnStock(products, o).map((p) => ({ id: p.id, slug: p.slug, name: p.name, price: p.price, image: p.images?.[0] || '', colors: p.colors || [], sizes: p.sizes || {} }));
  }
  return json({
    order: publicOrder(o), editable: state.editable, reason: state.reason, editCount: o.edit_count || 0,
    items: o.items.map((i) => ({ productId: i.productId, name: i.name, image: i.image, price: i.price, size: i.size, color: i.color || '', qty: i.qty, bundle: i.bundle || '' })),
    address: { ...splitAddress(o.address), landmark: o.landmark, pincode: o.pincode, city: o.city, state: o.state },
    catalogue,
  });
});

/** { items, address, save }. Without save it only prices the change; with save it makes it. */
export const POST = route(async (req, { params }) => {
  await limit('oedit:' + clientIp(req), 40, 600);
  const token = (await params).token;
  const o = await loadOrder(token);
  await limit('oedit-o:' + o.id, 30, 3600);
  const body = await readJson(req, 12000);
  const { commerce } = await getSettings();

  const wanted = Array.isArray(body.items) ? body.items.slice(0, 20).map((i) => ({ productId: String(i.productId), size: String(i.size), color: i.color ? String(i.color) : '', qty: Number(i.qty), bundle: i.bundle ? String(i.bundle) : '' })) : null;
  const ids = [...new Set([...(wanted || []).map((i) => i.productId), ...o.items.map((i) => i.productId)])].filter((i) => /^[0-9a-f-]{36}$/i.test(i));
  const products = productsWithOwnStock(must(await db().from('products').select(PRODUCT_COLUMNS).in('id', ids)), o);
  const discount = o.discount_code ? must(await db().from('discounts').select('*').eq('code', o.discount_code).maybeSingle()) : null;
  const plan = planOrderEdit({ order: o, input: { items: wanted }, products, commerce, discount });

  // Address: only when the form sent one and it is different.
  let addr = null;
  if (body.address && typeof body.address === 'object') {
    const a = { house: text(body.address.house, 60), area: text(body.address.area, 120), landmark: text(body.address.landmark, 120), pincode: text(body.address.pincode, 6) };
    const line = [a.house, a.area].filter(Boolean).join(', ');
    if (line !== o.address || a.landmark !== o.landmark || a.pincode !== o.pincode) {
      if (!isPin(a.pincode)) throw new CheckoutError('Please check the highlighted fields.', 422, { fields: { pincode: 'Enter a 6-digit PIN code.' } });
      const check = checkAddress({ ...a, city: o.city, state: o.state, method: o.payment_method, phoneVerified: o.phone_verified, geo: {} }, { blockedPins: commerce.blocked_pins, codOffPins: commerce.cod_off_pins, codOnPins: commerce.cod_on_pins });
      if (check.result === 'block') throw new CheckoutError('Please check the highlighted fields.', 422, { fields: check.blocks });
      addr = { address: line, landmark: a.landmark, pincode: a.pincode, city: check.city, state: check.state, address_check_result: check.result, address_check_reasons: check.reasons.map((r) => ({ code: r.code, text: r.text, soft: r.soft })) };
      plan.summary.push('Delivery address changed');
    }
  }
  const changed = plan.changed || Boolean(addr);
  const view = { totals: plan.totals, summary: plan.summary, blocked: plan.blocked, changed, oldTotal: o.total };
  if (!body.save) return json(view);

  if (plan.blocked) throw new CheckoutError(plan.blocked, 409);
  if (!changed) throw new CheckoutError('Nothing was changed.', 400);
  const t = plan.totals;
  const patch = { subtotal: t.subtotal, discount_code: plan.discount_code || '', bundle_discount: t.bundle_discount, discount_amount: t.discount_amount, prepaid_discount: t.prepaid_discount, shipping: t.shipping, cod_fee: t.cod_fee, total: t.total, due_now: t.due_now, ...(addr || {}) };
  const { data: done, error } = await db().rpc('edit_order', { p_id: o.id, p_items: plan.lines, p_patch: patch, p_summary: plan.summary, p_old_total: o.total });
  if (error) {
    if (/SOLD_OUT/.test(error.message)) throw new CheckoutError('Sorry, one of the items you chose just sold out. Please pick another size.', 409);
    if (/ORDER_CHANGED/.test(error.message)) throw new CheckoutError('This order just changed. Please reload the page and try again.', 409);
    throw new Error(error.message);
  }
  if (!done) throw new CheckoutError('This order has shipped, so it can no longer be changed.', 409);
  const fresh = must(await db().from('orders').select('*').eq('id', o.id).single());
  await emailOrderEdited(fresh, plan.summary).catch(() => {});
  return json({ ok: true, order: publicOrder(fresh), summary: plan.summary });
});
