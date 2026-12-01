import { CheckoutError } from './pricing';
import { DEFAULT_SETTINGS } from './settings-defaults';
import { PIXEL_ID, cleanPixelId } from './meta-pixel';

export function cleanSettings(key, input = {}, current = DEFAULT_SETTINGS[key]) {
  const out = { ...current };
  for (const [name, fallback] of Object.entries(DEFAULT_SETTINGS[key])) {
    if (input[name] === undefined) continue;
    if (typeof fallback === 'boolean') out[name] = Boolean(input[name]);
    else if (typeof fallback === 'number') {
      const n = Number(input[name]);
      const max = name === 'cod_upfront_percent' ? 100 : 1000000;
      if (input[name] === '' || !Number.isInteger(n) || n < 0 || n > max) throw new CheckoutError(`${name.replace(/_/g, ' ')}: enter a whole number from 0 to ${max}.`, 422);
      out[name] = n;
    } else if (name === 'order_prefix') {
      const v = String(input[name]).trim().toUpperCase();
      if (!/^[A-Z]{1,6}$/.test(v)) throw new CheckoutError('Order prefix: 1 to 6 letters.', 422);
      out[name] = v;
    } else if (name === 'meta_pixel_id') {
      const v = cleanPixelId(input[name]);
      if (v && !PIXEL_ID.test(v)) throw new CheckoutError('Meta Pixel ID: enter the 8 to 20 digit number only, or leave it empty to turn the Pixel off.', 422);
      out[name] = v;
    } else out[name] = String(input[name]).trim().slice(0, 500);
  }
  return out;
}
