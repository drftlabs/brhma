// What a customer may change on their own order, and what it costs. Pure code: the page, the API and the tests all use it.
import { buildLines, computeTotals, discountAmount, CheckoutError } from './pricing.js';
import { bundleDiscount } from './bundle.js';
import { rupees } from './format.js';

/** Open for edits until the parcel ships. Unpaid or pending orders and closed orders cannot be edited. */
export function editState(o) {
  if (!o) return { editable: false, reason: 'Order not found.' };
  if (['shipped', 'delivered'].includes(o.status) || ['shipped', 'out_for_delivery', 'delivered'].includes(o.stage)) return { editable: false, reason: 'This order has shipped, so it can no longer be changed.' };
  if (['cancelled', 'refunded', 'rto', 'refused'].includes(o.status)) return { editable: false, reason: 'This order is closed.' };
  if (!['paid', 'processing'].includes(o.status)) return { editable: false, reason: 'This order is not confirmed yet.' };
  return { editable: true, reason: '' };
}

const lineKey = (l) => [l.productId, l.size, l.color || '', l.bundle || ''].join('|');
const label = (l) => `${l.name}${l.size ? ' (size ' + l.size + (l.color ? ', ' + l.color : '') + ')' : ''}`;

/** Stock the customer may pick from: what is on the shelf plus what this order already holds. */
export function productsWithOwnStock(products, order) {
  const own = new Map();
  if (order.stock_deducted) for (const i of order.items) if (!i.short) own.set(i.productId + '|' + i.size, (own.get(i.productId + '|' + i.size) || 0) + i.qty);
  return products.map((p) => ({ ...p, sizes: Object.fromEntries(Object.entries(p.sizes || {}).map(([s, n]) => [s, (Number(n) || 0) + (own.get(p.id + '|' + s) || 0)])) }));
}

/** Plain-English list of what changed, for the admin and the customer's email. */
export function describeChanges(oldItems, newLines, addressChanged, oldTotal, newTotal) {
  const out = [];
  const oldMap = new Map(oldItems.map((l) => [lineKey(l), l]));
  const newMap = new Map(newLines.map((l) => [lineKey(l), l]));
  const gone = oldItems.filter((l) => !newMap.has(lineKey(l)));
  const added = newLines.filter((l) => !oldMap.has(lineKey(l)));
  const pairedGone = new Set();
  for (const a of added.slice()) {
    const g = gone.find((x) => x.productId === a.productId && !pairedGone.has(lineKey(x)) && x.qty === a.qty);
    if (g) {
      pairedGone.add(lineKey(g)); added.splice(added.indexOf(a), 1);
      const parts = [];
      if (g.size !== a.size) parts.push(`size ${g.size} to ${a.size}`);
      if ((g.color || '') !== (a.color || '')) parts.push(`colour ${g.color || 'none'} to ${a.color || 'none'}`);
      out.push(`${a.name}: changed ${parts.join(' and ')}`);
    }
  }
  for (const g of gone) if (!pairedGone.has(lineKey(g))) out.push(`Removed ${label(g)} × ${g.qty}`);
  for (const a of added) out.push(`Added ${label(a)} × ${a.qty}`);
  for (const n of newLines) { const o = oldMap.get(lineKey(n)); if (o && o.qty !== n.qty) out.push(`${label(n)}: quantity ${o.qty} to ${n.qty}`); }
  if (addressChanged) out.push('Delivery address changed');
  if (oldTotal !== newTotal) out.push(`Order total ${rupees(oldTotal)} to ${rupees(newTotal)}`);
  return out;
}

/**
 * @param order     the orders row
 * @param input     { items: [{productId,size,color,qty}] }  (omit to keep the items)
 * @param products  catalogue rows already adjusted with productsWithOwnStock()
 * @param commerce  the commerce settings
 * @param discount  the discounts row of the code already on the order, or null
 * @returns { lines, totals, discount_code, summary, changed, blocked }  blocked is a message or ''.
 */
export function planOrderEdit({ order, input = {}, products, commerce, discount = null, now }) {
  const state = editState(order);
  if (!state.editable) throw new CheckoutError(state.reason, 409);
  // Only the address is changing: the items and every amount stay exactly as they were.
  if (!Array.isArray(input.items) || !input.items.length) {
    const t = { subtotal: order.subtotal, bundle_discount: order.bundle_discount || 0, discount_amount: order.discount_amount, prepaid_discount: order.prepaid_discount || 0, shipping: order.shipping, cod_fee: order.cod_fee, total: order.total, due_now: order.due_now };
    return { lines: order.items, totals: t, discount_code: order.discount_code, summary: [], changed: false, blocked: '' };
  }
  const cart = input.items;
  const lines = buildLines(cart, products);
  // The code was already used for this order, so its use limit and expiry must not stop it now. Its minimum order still applies.
  let keep = null; let dropped = false;
  if (discount) { try { keep = { ...discount, max_uses: null, expires_at: null, active: true }; discountAmount(keep, lines.reduce((s, l) => s + l.price * l.qty, 0) - bundleDiscount(lines), now); } catch { keep = null; dropped = true; } }
  const totals = computeTotals({ lines, discount: keep, method: order.payment_method, settings: commerce, now });
  const summary = describeChanges(order.items, lines, false, order.total, totals.total);
  if (dropped) summary.push(`Code ${order.discount_code} no longer applies to the new order value`);
  let blocked = '';
  if (order.amount_paid > 0 && totals.total !== order.total) blocked = 'This order has already been paid for, so a change that alters the amount cannot be made here. You can still change size, colour or address when the amount stays the same, or message us on WhatsApp and we will help.';
  return { lines, totals, discount_code: keep ? order.discount_code : null, summary, changed: summary.length > 0, blocked };
}
