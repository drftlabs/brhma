import { rupees } from './format';
import { amountDue, paymentState } from './pricing';
import { orderKey } from './tokens';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');

/** Never throws: an email problem must not undo an order. */
export async function sendEmail(to, subject, html) {
  if (!process.env.RESEND_API_KEY || !to) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', cache: 'no-store', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html }),
    });
    if (!res.ok) console.error('Email failed', res.status, await res.text());
    return res.ok;
  } catch (e) { console.error('Email failed', e); return false; }
}
const shell = (title, body) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#141416;background:#F2EFE8"><p style="font-weight:900;letter-spacing:6px">BRHMA</p><h2 style="font-weight:300">${esc(title)}</h2>${body}<p style="margin-top:24px;font-size:12px;color:#4A4945">My energy, my rule.</p></div>`;
const table = (o) => `<table style="width:100%;border-collapse:collapse">${o.items.map((i) => `<tr><td style="padding:6px 0;border-top:1px solid #CFCBC2">${esc(i.name)}, size ${esc(i.size)} × ${i.qty}</td><td align="right" style="border-top:1px solid #CFCBC2">${rupees(i.price * i.qty)}</td></tr>`).join('')}</table><p>Total <b>${rupees(o.total)}</b><br>Payment: ${esc(paymentState(o))}${amountDue(o) ? `<br>Due on delivery: <b>${rupees(amountDue(o))}</b>` : ''}</p>`;
const track = (o) => `<p><a href="${site()}/track?o=${encodeURIComponent(o.order_number)}">Track your order</a></p>`;

export async function emailOrderConfirmed(o) {
  await sendEmail(o.email, `Order ${o.order_number} confirmed`, shell('Your order is confirmed.', `<p>Order <b>${esc(o.order_number)}</b></p>${table(o)}${track(o)}`));
  await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, `New order ${o.order_number}: ${rupees(o.total)}`, shell('New order', `<p>${esc(o.order_number)} from ${esc(o.name)}, ${esc(o.city)}</p>${table(o)}<p>${esc(o.notes || '')}</p><p><a href="${site()}/admin/orders/${o.id}">Open in admin</a></p>`));
}
export const emailShipped = (o) => sendEmail(o.email, `Order ${o.order_number} has shipped`, shell('Your order is on the way.', `<p>Courier: <b>${esc(o.courier)}</b><br>Tracking number: <b>${esc(o.tracking_number)}</b></p>${o.tracking_url ? `<p><a href="${esc(o.tracking_url)}">Track the parcel</a></p>` : ''}${table(o)}${track(o)}`));
export const emailDelivered = (o) => sendEmail(o.email, `Order ${o.order_number} delivered`, shell('Delivered.', `<p>Order ${esc(o.order_number)} is marked as delivered.</p>`));
export const emailCancelled = (o) => sendEmail(o.email, `Order ${o.order_number} cancelled`, shell('Your order was cancelled.', `<p>Order ${esc(o.order_number)}. ${esc(o.cancel_reason || '')}</p>${o.amount_paid ? `<p>Any amount you paid (${rupees(o.amount_paid)}) will be refunded as set out in our refund policy.</p>` : ''}`));
export const emailReminder = (c) => sendEmail(c.email, 'Your bag is waiting', shell('You left something behind.', `<p>Your bag worth ${rupees(c.value)} is saved on the device you used.</p><p><a href="${site()}/checkout">Return to checkout</a></p><p style="font-size:12px">To stop these reminders, reply to this email.</p>`));
export const successUrl = (n) => `/checkout/success?o=${encodeURIComponent(n)}&k=${orderKey(n)}`;
/** The e-commerce rules ask for the customer to get a copy of the complaint as recorded. */
export const emailMessageCopy = (m) => sendEmail(m.email, m.kind === 'complaint' ? `Your complaint ${m.reference}` : `We received your message ${m.reference}`, shell(m.kind === 'complaint' ? 'Your complaint, as we recorded it.' : 'We received your message.', `<p>Reference <b>${esc(m.reference)}</b>${m.order_number ? `<br>Order ${esc(m.order_number)}` : ''}</p><p>Name: ${esc(m.name)}<br>Email: ${esc(m.email)}${m.phone ? `<br>Phone: ${esc(m.phone)}` : ''}</p><p style="white-space:pre-wrap">${esc(m.body)}</p>${m.kind === 'complaint' ? '<p>We acknowledge complaints within 48 hours and aim to resolve them within one month.</p>' : ''}`));
/** After a customer edits their own order: a copy for them, and a heads-up for the team. */
export async function emailOrderEdited(o, summary) {
  const list = `<ul>${summary.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  await sendEmail(o.email, `Order ${o.order_number} updated`, shell('Your order was updated.', `<p>Order <b>${esc(o.order_number)}</b></p>${list}${table(o)}${track(o)}`));
  await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, `Customer edited order ${o.order_number}`, shell('Customer edited an order', `<p>${esc(o.order_number)} from ${esc(o.name)}</p>${list}${table(o)}<p><a href="${site()}/admin/orders/${o.id}">Open in admin</a></p>`));
}
