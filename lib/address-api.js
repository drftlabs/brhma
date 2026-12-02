// Shared helpers for the /api/address/* routes.
import { allow, clientIp } from './http';
import { hasSupabase } from './supabase-admin';
import { getSettings } from './settings';
import { CheckoutError } from './pricing';
import { inPinList } from './pin-lookup';
import { googleOn, reverseGeocode, pinFrom, shapeAddress, inIndia } from './google-address';

/** Per-IP limit. If the limit store is down the form keeps working. */
export async function guard(req, name, max, seconds) {
  if (!hasSupabase()) return;
  let ok = true;
  try { ok = await allow(`addr-${name}:${clientIp(req)}`, max, seconds); } catch { ok = true; }
  if (!ok) throw new CheckoutError('Too many address lookups. Please type your address instead.', 429);
}
export const needGoogle = () => { if (!googleOn()) throw new CheckoutError('Address search is not available.', 503, { off: true }); };
export const validSession = (s) => /^[A-Za-z0-9-]{16,64}$/.test(String(s || ''));

/** The admin lists, read straight from the database (never cached, so a change applies at once). */
export async function deliveryLists() {
  try { const { commerce } = await getSettings(); return { blockedPins: commerce.blocked_pins || '', codOffPins: commerce.cod_off_pins || '', codOnPins: commerce.cod_on_pins || '' }; } catch { return { blockedPins: '', codOffPins: '', codOnPins: '' }; }
}
export const pinFlags = (pin, lists) => ({ serviceable: !inPinList(pin, lists.blockedPins), codOk: !inPinList(pin, lists.codOffPins) && (!String(lists.codOnPins || '').trim() || inPinList(pin, lists.codOnPins)) });

/** When Google gave an address without a PIN, ask Google again with its coordinates. */
export async function withPin(shaped, components) {
  if (shaped.pincode || !inIndia(shaped.lat, shaped.lon)) return shaped;
  try {
    const g = await reverseGeocode(shaped.lat, shaped.lon);
    const pin = pinFrom(g.components) || pinFrom(g.all);
    if (pin) return shapeAddress({ components: [...components.filter((c) => !c.types.includes('postal_code')), { types: ['postal_code'], name: pin }], lat: shaped.lat, lon: shaped.lon, area: shaped.area, source: shaped.source });
  } catch { /* the customer types the PIN */ }
  return shaped;
}
