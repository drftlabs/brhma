import { CheckoutError } from './pricing';

export const META_ERRORS = {
  190: 'The WhatsApp access token is invalid or expired.',
  100: 'WhatsApp rejected the request. Check the Phone number ID and permissions.',
  10: 'The token does not have permission for this WhatsApp number.',
  131030: 'This number is not in the allowed list of the WhatsApp test number.',
  131037: 'The WhatsApp display name is not approved yet.',
  132001: 'The WhatsApp template or its language was not found.',
  131042: 'A payment method is missing on the WhatsApp account.',
  131047: 'WhatsApp blocked this message under its 24-hour rule.',
  130429: 'WhatsApp rate limit reached. Try again shortly.',
};
// Test mode never runs on the live Vercel site, or once a live Razorpay key is in place.
export const testMode = () => process.env.OTP_TEST_MODE === '1' && process.env.VERCEL_ENV !== 'production' && !String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_live_');
// Meta retires each Graph API version after about two years. Change WHATSAPP_API_VERSION when it does.
export const apiVersion = () => process.env.WHATSAPP_API_VERSION || 'v26.0';

export async function sendCodeOnWhatsApp(phone, code) {
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_ID) {
    console.error('WhatsApp is not set up: add WHATSAPP_TOKEN and WHATSAPP_PHONE_ID');
    throw new CheckoutError('Cash on delivery codes are not available right now. Please pay online.', 503, { ref: 'WA-SETUP' });
  }
  const res = await fetch(`https://graph.facebook.com/${apiVersion()}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + process.env.WHATSAPP_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: '91' + phone, type: 'template',
      template: {
        name: process.env.WHATSAPP_TEMPLATE || 'cod_otp', language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
        components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }, { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] }],
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const n = data?.error?.code ?? res.status;
    console.error('WhatsApp send failed', n, META_ERRORS[n] || '', data?.error?.message);
    throw new CheckoutError(`We could not send the WhatsApp code. Please try again or choose online payment. Reference: WA-${n}`, 502, { ref: 'WA-' + n });
  }
  return data?.messages?.[0]?.id || null;
}

/**
 * Asks the customer on WhatsApp to confirm their delivery address. Needs an approved Utility template, named by
 * WHATSAPP_ADDRESS_TEMPLATE (default "address_confirm"), with three body variables: {{1}} first name, {{2}} order number, {{3}} address.
 */
export async function sendAddressConfirm(phone, { name, orderNumber, address }) {
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_ID) throw new CheckoutError('WhatsApp is not set up: add WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in Vercel.', 503, { ref: 'WA-SETUP' });
  const one = (s) => String(s || '').replace(/[\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, 300);
  const res = await fetch(`https://graph.facebook.com/${apiVersion()}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + process.env.WHATSAPP_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp', to: '91' + phone, type: 'template',
      template: {
        name: process.env.WHATSAPP_ADDRESS_TEMPLATE || 'address_confirm', language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
        components: [{ type: 'body', parameters: [one(String(name).split(' ')[0]), one(orderNumber), one(address)].map((text) => ({ type: 'text', text })) }],
      },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const n = data?.error?.code ?? res.status;
    console.error('WhatsApp address message failed', n, META_ERRORS[n] || '', data?.error?.message);
    throw new CheckoutError(`The WhatsApp message could not be sent. ${META_ERRORS[n] || ''} Reference: WA-${n}`.replace('  ', ' '), 502, { ref: 'WA-' + n });
  }
  return data?.messages?.[0]?.id || null;
}
