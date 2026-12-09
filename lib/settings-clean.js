import { CheckoutError } from './pricing';
import { DEFAULT_SETTINGS } from './settings-defaults';
import { PIXEL_ID, cleanPixelId } from './meta-pixel';
import { parsePinList } from './pin-lookup';
import { CLARITY_ID, cleanClarityId } from './clarity';
import { OLD_RISK_KEYS, RULE_CODES } from './risk-defaults.js';

export function cleanSettings(key, input = {}, current = DEFAULT_SETTINGS[key]) {
  const out = { ...current };
  for (const [name, fallback] of Object.entries(DEFAULT_SETTINGS[key])) {
    if (input[name] === undefined) continue;
    if (typeof fallback === 'boolean') out[name] = Boolean(input[name]);
    else if (typeof fallback === 'number') {
      const n = Number(input[name]);
      const max = name === 'cod_upfront_percent' ? 100 : name === 'risk_cod_cache_hours' ? 720 : name === 'risk_ip_days' || name === 'risk_duplicate_days' ? 365 : 1000000;
      if (input[name] === '' || !Number.isInteger(n) || n < 0 || n > max) throw new CheckoutError(`${name.replace(/_/g, ' ')}: enter a whole number from 0 to ${max}.`, 422);
      out[name] = n;
    } else if (name === 'prepaid_discount_type') {
      const v = String(input[name]).trim();
      if (!['none', 'flat', 'percent'].includes(v)) throw new CheckoutError('Prepaid discount: choose none, rupees off or percent off.', 422);
      out[name] = v;
    } else if (name === 'risk_mode') {
      const v = String(input[name]).trim();
      if (!['off', 'shadow', 'on'].includes(v)) throw new CheckoutError('Order risk: choose Off, Shadow or On.', 422);
      out[name] = v;
    } else if (name === 'order_prefix') {
      const v = String(input[name]).trim().toUpperCase();
      if (!/^[A-Z]{1,6}$/.test(v)) throw new CheckoutError('Order prefix: 1 to 6 letters.', 422);
      out[name] = v;
    } else if (name === 'blocked_pins' || name === 'cod_off_pins' || name === 'cod_on_pins') {
      const { items, bad } = parsePinList(input[name]);
      const label = name === 'blocked_pins' ? 'Not serviceable PINs' : name === 'cod_on_pins' ? 'COD allowed PINs' : 'COD off PINs';
      const cap = name === 'cod_on_pins' ? 25000 : 3000;
      if (bad.length) throw new CheckoutError(`${label}: these are not a 6-digit PIN or a start such as 79*: ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? '…' : ''}`, 422);
      if (items.length > cap) throw new CheckoutError(`${label}: at most ${cap} entries. Use a start such as 79* for a whole region.`, 422);
      out[name] = items.join(', ');
    } else if (name === 'clarity_project_id') {
      const v = cleanClarityId(input[name]);
      if (v && !CLARITY_ID.test(v)) throw new CheckoutError('Clarity Project ID: 6 to 20 letters and numbers only (Clarity > Settings > Overview), or leave it empty to turn Clarity off.', 422);
      out[name] = v;
    } else if (name === 'clarity_recordings_url') {
      const v = String(input[name] || '').trim().slice(0, 300);
      if (v && !/^https:\/\/clarity\.microsoft\.com\/[^\s]*$/.test(v)) throw new CheckoutError('Clarity recordings link: paste the address from your browser while you are on the Recordings page (it starts with https://clarity.microsoft.com/), or leave it empty.', 422);
      out[name] = v;
    } else if (name === 'meta_pixel_id') {
      const v = cleanPixelId(input[name]);
      if (v && !PIXEL_ID.test(v)) throw new CheckoutError('Meta Pixel ID: enter the 8 to 20 digit number only, or leave it empty to turn the Pixel off.', 422);
      out[name] = v;
    } else out[name] = String(input[name]).trim().slice(0, 500);
  }
  if (key === 'commerce') {
    for (const k of OLD_RISK_KEYS) delete out[k]; // the earlier points rules are gone
    for (const k of Object.keys(out)) if (k.startsWith('risk_') && !(k in DEFAULT_SETTINGS.commerce)) delete out[k];
    for (const c of RULE_CODES) if (out['risk_token_' + c]) out['risk_flag_' + c] = true;   // asking for the token always means marking Risky
    if (out.risk_duplicate_days < 1) throw new CheckoutError('Order risk: the duplicate order window must be at least 1 day.', 422);
    if (out.risk_units < 2) throw new CheckoutError('Order risk: "several units" must be 2 or more (1 would make every order Risky).', 422);
    if (out.risk_gps_km < 1) throw new CheckoutError('Order risk: the GPS distance must be at least 1 km.', 422);
    if (out.risk_cod_cache_hours < 1) throw new CheckoutError('Order risk: remember a PIN answer for at least 1 hour.', 422);
    if (out.risk_checkout_seconds < 1) throw new CheckoutError('Order risk: the checkout time must be at least 1 second.', 422);
  }
  if (key === 'commerce' && out.prepaid_discount_type === 'percent' && Number(out.prepaid_discount_value) > 90) throw new CheckoutError('Prepaid discount: a percentage above 90 is not allowed.', 422);
  if (key === 'commerce' && out.wa_recovery) {
    if (out.recovery_discount_percent < 1 || out.recovery_discount_percent > 90) throw new CheckoutError('Cart reminder discount: enter a percentage from 1 to 90 (the WhatsApp message promises a discount).', 422);
    if (out.recovery_delay_min < 10 || out.recovery_delay_min > 1440) throw new CheckoutError('Cart reminder: wait between 10 and 1440 minutes before sending.', 422);
    if (out.recovery_valid_hours < 1 || out.recovery_valid_hours > 168) throw new CheckoutError('Cart reminder: the discount can last 1 to 168 hours.', 422);
  }
  return out;
}
