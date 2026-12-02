// Offline PIN code lookup over the India Post directory saved in lib/pin-data.js. Server only: the data is large and must not reach the browser.
import data from './pin-data.js';

const SCALE = data.scale || 100000;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** City shown for a district. India Post lists districts, so "Bengaluru Urban" becomes "Bengaluru" and every Delhi district becomes "Delhi". */
export function cityOfDistrict(district, state) {
  if (state === 'Delhi') return 'Delhi';
  return String(district || '').replace(/\s+(Urban|Rural|Suburban|City|Metropolitan|Metro)$/i, '').trim();
}

/** Details of one PIN, or null when India Post has no such PIN. */
export function lookupPin(pin) {
  const r = Object.prototype.hasOwnProperty.call(data.pins, String(pin)) ? data.pins[pin] : null;
  if (!r) return null;
  const state = data.states[r[0]];
  const district = data.districts[r[1]];
  return {
    pin: String(pin), state, district, city: cityOfDistrict(district, state),
    areas: r[4] ? r[4].split('|') : [],
    lat: r[2] ? r[2] / SCALE : null, lon: r[3] ? r[3] / SCALE : null, reach: r[5] || 0,
  };
}

/**
 * The city to use for a PIN. A name the customer or Google gave is kept when it is the district, the city, or the name of a post office
 * of this PIN (so "Noida" stays "Noida" even though India Post lists the district as Gautam Buddha Nagar). Anything else is replaced.
 */
export function cityFor(entry, hint) {
  const h = norm(hint);
  if (h && [entry.city, entry.district, ...entry.areas].some((n) => { const x = norm(n); return x === h || x.split(' ').includes(h) || (h.length >= 4 && x.startsWith(h)); })) return String(hint).trim();
  return entry.city;
}
export const sameName = (a, b) => norm(a) === norm(b);

export function distanceKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const x = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

/** Admin lists: PINs and prefixes separated by commas, spaces or lines. "560001" is one PIN, "79*" is every PIN starting 79. */
export function parsePinList(text) {
  const items = [...new Set(String(text || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];
  const bad = items.filter((x) => !/^([1-9]\d{5}|[1-9]\d{1,4}\*)$/.test(x));
  return { items: items.filter((x) => !bad.includes(x)), bad };
}
export function inPinList(pin, text) {
  return parsePinList(text).items.some((x) => (x.endsWith('*') ? String(pin).startsWith(x.slice(0, -1)) : x === String(pin)));
}
export const PIN_DATA_INFO = { source: data.source, version: data.version, count: Object.keys(data.pins).length };
