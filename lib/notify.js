// WhatsApp messages the shop sends on its own: order placed, order shipped, order delivered (off until you turn it on)
// and the cart reminder. Each one is an approved template (see WHATSAPP_NOTIFICATIONS.md). Nothing here ever throws:
// a WhatsApp problem must never undo an order. Each message is claimed in the wa_messages table first, so it can only go out once.
import { orderLinkToken, recoveryToken } from './tokens';
import { apiVersion, META_ERRORS } from './whatsapp';
import { rupees } from './format';
import { amountDue } from './pricing';

/** Template names. Several brands share one WhatsApp account, so ours start with brhma_. Change them with these variables if needed. */
export const TEMPLATE = {
  order_placed: () => process.env.WHATSAPP_TPL_ORDER_PLACED || 'brhma_order_confirmed',
  order_shipped: () => process.env.WHATSAPP_TPL_ORDER_SHIPPED || 'brhma_order_shipped',
  order_delivered: () => process.env.WHATSAPP_TPL_ORDER_DELIVERED || 'brhma_order_delivered',
  cart_recovery: () => process.env.WHATSAPP_TPL_CART_RECOVERY || 'brhma_cart_reminder',
};
export const configured = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');

/** A template variable may not hold line breaks, tabs or long runs of spaces. */
export const clean = (s, max = 60) => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, max) || '-';
const first = (name) => clean(String(name || '').trim().split(/\s+/)[0] || 'there', 30);
/** "Orbit Tee × 1" or "Orbit Tee × 1 + 2 more". */
export function itemsText(items) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return 'your items';
  const head = `${list[0].name} × ${list[0].qty}`;
  return clean(list.length > 1 ? `${head} + ${list.length - 1} more` : head, 90);
}
export const paymentText = (o) => (o.payment_method === 'cod' && amountDue(o) > 0 ? `Cash on delivery, pay ${rupees(amountDue(o))} on delivery` : o.amount_paid >= o.total ? 'Paid online' : amountDue(o) > 0 ? `Part paid, ${rupees(amountDue(o))} due on delivery` : 'Paid');

/** What goes into each template. {{1}}.. in order, plus the value that completes the button link. */
export function buildMessage(kind, data) {
  if (kind === 'order_placed') { const o = data; return { name: TEMPLATE.order_placed(), params: [first(o.name), clean(o.order_number, 30), itemsText(o.items), clean(rupees(o.total), 20), clean(paymentText(o), 80)], button: orderLinkToken(o.id) }; }
  if (kind === 'order_shipped') { const o = data; return { name: TEMPLATE.order_shipped(), params: [first(o.name), clean(o.order_number, 30), clean(o.courier, 40), clean(o.tracking_number, 40)], button: orderLinkToken(o.id) }; }
  if (kind === 'order_delivered') { const o = data; return { name: TEMPLATE.order_delivered(), params: [first(o.name), clean(o.order_number, 30)], button: orderLinkToken(o.id) }; }
  if (kind === 'cart_recovery') { const { checkout: c, percent, hours } = data; return { name: TEMPLATE.cart_recovery(), params: [first(c.name), itemsText(c.cart), clean(String(hours), 4), clean(String(percent), 3)], button: recoveryToken(c.session_id) }; }
  throw new Error('Unknown message ' + kind);
}

/** One call to the WhatsApp Cloud API. Returns the message id, or throws an Error with .code (Meta's error number). */
export async function sendTemplate(phone, msg, fetcher = fetch) {
  const body = {
    messaging_product: 'whatsapp', to: '91' + phone, type: 'template',
    template: {
      name: msg.name, language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
      components: [{ type: 'body', parameters: msg.params.map((text) => ({ type: 'text', text })) }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: msg.button }] }],
    },
  };
  const res = await fetcher(`https://graph.facebook.com/${apiVersion()}/${process.env.WHATSAPP_PHONE_ID}/messages`, { method: 'POST', cache: 'no-store', headers: { Authorization: 'Bearer ' + process.env.WHATSAPP_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(META_ERRORS[data?.error?.code] || data?.error?.message || 'WhatsApp error'); e.code = String(data?.error?.code ?? res.status); throw e; }
  return data?.messages?.[0]?.id || null;
}

const defaultStore = {
  async claim(kind, ref, phone) { const { db } = await import('./supabase-admin'); const { error } = await db().from('wa_messages').insert({ kind, ref, phone }); if (!error) return true; if (error.code === '23505') return false; throw new Error(error.message); },
  async finish(kind, ref, fields) { const { db } = await import('./supabase-admin'); await db().from('wa_messages').update(fields).eq('kind', kind).eq('ref', ref); },
};
/** Claims the message, sends it, records the result. Returns 'sent', 'duplicate', 'off' or 'failed'. */
export async function sendOnce(kind, ref, phone, msg, { store = defaultStore, fetcher = fetch } = {}) {
  if (!configured() || !/^[6-9]\d{9}$/.test(String(phone || ''))) return 'off';
  try {
    if (!(await store.claim(kind, ref, phone))) return 'duplicate';
    try { const id = await sendTemplate(phone, msg, fetcher); await store.finish(kind, ref, { message_id: id }); return 'sent'; }
    catch (e) { console.error('WhatsApp message failed', kind, e.code, e.message); await store.finish(kind, ref, { error_code: e.code || 'ERR' }).catch(() => {}); return 'failed'; }
  } catch (e) { console.error('WhatsApp message could not be recorded', e.message); return 'failed'; }
}

async function on(flag) { try { const { getSettings } = await import('./settings'); return Boolean((await getSettings()).commerce[flag]); } catch { return false; } }

export async function notifyOrderPlaced(o) { if (!(await on('wa_order_placed'))) return 'off'; return sendOnce('order_placed', o.id, o.phone, buildMessage('order_placed', o)); }
/** again = staff pressed "resend": allowed any number of times, each one is its own message. */
export async function notifyShipped(o, again = false) { if (!(await on('wa_shipped'))) return 'off'; return sendOnce('order_shipped', again ? `${o.id}:${Date.now()}` : o.id, o.phone, buildMessage('order_shipped', o)); }
export async function notifyDelivered(o) { if (!(await on('wa_delivered'))) return 'off'; return sendOnce('order_delivered', o.id, o.phone, buildMessage('order_delivered', o)); }
