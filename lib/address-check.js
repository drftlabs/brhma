// One shared address check. Pure code, used by the server when an order is created, and by the tests.
// Hard blocks stop the order. Soft flags let the order through and show a notice in Admin > Orders.
import { lookupPin, cityFor, sameName, distanceKm, inPinList } from './pin-lookup.js';

// How far (in km) the typed PIN's centre may be from the pinned location before the order is flagged.
// PIN areas are small in cities and big in the countryside, so the post offices' own spread is added to this base.
export const BASE_DISTANCE_KM = 35;
const INDIA = { latMin: 6, latMax: 37.5, lonMin: 67, lonMax: 98 };
const SOURCES = ['gps', 'google', 'typed'];

const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const KEYBOARD = ['qwert', 'asdf', 'zxcv', 'sdfg', 'wert', 'xcvb', 'hjkl', 'qaz', 'wsx', 'edc', '1234', '0000', '4321'];
const JUNK_WORDS = new Set(['test', 'testing', 'abc', 'abcd', 'xyz', 'xxx', 'na', 'nil', 'none', 'no', 'nothing', 'null', 'undefined', 'dummy', 'fake', 'temp', 'lol', 'hi', 'hello', 'ok', 'okay', 'asdf', 'asd', 'qwerty', 'idk', 'dontknow', 'nolandmark', 'nearby', 'near', 'here', 'home', 'house', 'address', 'landmark']);

/** True when the text is clearly not a real address part. Looks at one field at a time. */
export function isJunkText(value, { allowDigitsOnly = false } = {}) {
  const raw = String(value || '').trim();
  const s = squash(raw);
  if (s.length < 1) return true;
  if (!/[a-z0-9]/i.test(raw)) return true;                         // only symbols
  if (!allowDigitsOnly && /^\d+$/.test(s)) return true;            // a landmark cannot be only numbers
  if (JUNK_WORDS.has(s)) return true;
  if (/(.)\1{3,}/.test(s)) return true;                            // xxxx, aaaa, 1111
  if (s.length >= 2 && new Set(s).size === 1 && s.length >= 3) return true;
  if (s.length >= 6 && /^(.{1,3})\1{2,}$/.test(s)) return true;   // abcabcabc
  if (s.length >= 4 && KEYBOARD.some((k) => s.includes(k)) && !/\s/.test(raw)) return true; // asdfgh
  return false;
}
const toNum = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
/** Coordinates sent by the browser: both numbers inside India, or both dropped. */
export function cleanGeo(g = {}) {
  const lat = toNum(g.lat); const lon = toNum(g.lon);
  const ok = Number.isFinite(lat) && Number.isFinite(lon) && lat >= INDIA.latMin && lat <= INDIA.latMax && lon >= INDIA.lonMin && lon <= INDIA.lonMax;
  const source = ok && SOURCES.includes(g.source) && g.source !== 'typed' ? g.source : 'typed';
  const googlePin = /^[1-9]\d{5}$/.test(String(g.googlePin || '')) ? String(g.googlePin) : '';
  return { lat: ok ? Math.round(lat * 1e6) / 1e6 : null, lon: ok ? Math.round(lon * 1e6) / 1e6 : null, source, googlePin };
}

// "UP", "Uttar Pradesh", "NCT of Delhi" and "Delhi" all count as the same state.
const initials = (s) => String(s || '').toLowerCase().split(/[^a-z]+/).filter((w) => w && !['and', 'of', 'the'].includes(w)).map((w) => w[0]).join('');
const stateMatches = (typed, real) => {
  const a = squash(typed); const b = squash(real);
  return !a || a === b || a.includes(b) || b.includes(a) || a === initials(real) || (a.length >= 4 && b.startsWith(a.slice(0, 4)));
};

const REASON = {
  far: (km) => `The typed PIN is about ${Math.round(km)} km from the pinned location.`,
  pin_differs: (a, b) => `Google gave PIN ${a}, the customer typed ${b}.`,
  state_differs: (typed, real) => `State was "${typed}"; the PIN belongs to ${real}. Corrected.`,
  city_corrected: (typed, real) => `City was "${typed}"; changed to ${real} to match the PIN.`,
  phone: 'Phone number was not confirmed with a WhatsApp code.',
};

/**
 * @param a  { house, area, landmark, pincode, city, state, method: 'cod'|'online', phoneVerified, geo }
 * @param lists { blockedPins, codOffPins, codOnPins (when filled, COD is only for these) } admin lists as text
 * @returns { result: 'pass'|'flag'|'block', blocks: {field: message}, reasons: [{code, text, soft}], city, state, geo }
 */
export function checkAddress(a, lists = {}) {
  const blocks = {};
  const reasons = [];
  const house = String(a.house || '').replace(/\s+/g, ' ').trim();
  const area = String(a.area || '').replace(/\s+/g, ' ').trim();
  const landmark = String(a.landmark || '').replace(/\s+/g, ' ').trim();
  const geo = cleanGeo(a.geo);

  if (!house) blocks.house = 'Enter your house or flat number.';
  else if (house.length < 2 && !/^\d$/.test(house)) blocks.house = 'Enter your house or flat number.';
  else if (isJunkText(house, { allowDigitsOnly: true })) blocks.house = 'Enter your real house or flat number.';
  if (!area) blocks.area = 'Enter your area.';
  else if (area.length < 2 || isJunkText(area)) blocks.area = 'Enter your real area name.';
  if (!landmark) blocks.landmark = 'Enter a nearby landmark.';
  else if (landmark.length < 2 || isJunkText(landmark)) blocks.landmark = 'Enter a real nearby landmark, for example a shop, school or temple.';

  const entry = /^[1-9]\d{5}$/.test(String(a.pincode || '')) ? lookupPin(a.pincode) : null;
  if (!entry) blocks.pincode = 'We could not find this PIN code. Check it and try again.';
  let city = String(a.city || '').trim();
  let state = String(a.state || '').trim();

  if (entry) {
    if (inPinList(entry.pin, lists.blockedPins)) blocks.pincode = 'Sorry, we do not deliver to this PIN code yet.';
    else if (a.method === 'cod' && (inPinList(entry.pin, lists.codOffPins) || (String(lists.codOnPins || '').trim() && !inPinList(entry.pin, lists.codOnPins)))) blocks.pincode = 'Cash on delivery is not available for this PIN code. Please pay online.';

    if (!sameName(state, entry.state)) { if (state && !stateMatches(state, entry.state)) reasons.push({ code: 'state_differs', text: REASON.state_differs(state, entry.state), soft: true }); state = entry.state; }
    const goodCity = cityFor(entry, city);
    if (!sameName(city, goodCity)) { if (city) reasons.push({ code: 'city_corrected', text: REASON.city_corrected(city, goodCity), soft: false }); city = goodCity; }

    if (geo.googlePin && geo.googlePin !== entry.pin) reasons.push({ code: 'pin_differs', text: REASON.pin_differs(geo.googlePin, entry.pin), soft: true });
    if (geo.lat !== null && entry.lat !== null) {
      const km = distanceKm(geo.lat, geo.lon, entry.lat, entry.lon);
      if (km > BASE_DISTANCE_KM + entry.reach) reasons.push({ code: 'far', text: REASON.far(km), soft: true });
    }
  }
  if (a.method === 'cod' && a.phoneVerified === false) reasons.push({ code: 'phone', text: REASON.phone, soft: true });

  const flags = reasons.filter((r) => r.soft);
  const result = Object.keys(blocks).length ? 'block' : flags.length ? 'flag' : 'pass';
  return { result, blocks, reasons, city, state, geo, entry };
}
