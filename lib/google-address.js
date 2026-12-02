// Talks to Google for the address form. Server only: GOOGLE_MAPS_API_KEY never leaves the server.
// Only address fields are requested (address components, coordinates, formatted address), which keeps the calls in Google's cheapest tier.
import { lookupPin, cityFor } from './pin-lookup.js';

export const googleOn = () => Boolean(process.env.GOOGLE_MAPS_API_KEY);
const TIMEOUT_MS = 4000;
const INDIA = { latMin: 6, latMax: 37.5, lonMin: 67, lonMax: 98 };
export const inIndia = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= INDIA.latMin && lat <= INDIA.latMax && lon >= INDIA.lonMin && lon <= INDIA.lonMax;

async function google(url, init = {}) {
  const res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error('Google ' + res.status);
  return res.json();
}

/** Suggestions for what the customer has typed so far. India only. One session token per address entry keeps these free. */
export async function suggest(input, sessionToken) {
  const body = { input, sessionToken, includedRegionCodes: ['in'], languageCode: 'en', regionCode: 'in' };
  const j = await google('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY }, body: JSON.stringify(body),
  });
  return (j.suggestions || []).map((s) => s.placePrediction).filter(Boolean).slice(0, 6).map((p) => ({
    id: p.placeId, main: p.structuredFormat?.mainText?.text || p.text?.text || '', secondary: p.structuredFormat?.secondaryText?.text || '',
  })).filter((x) => x.id && x.main);
}

/** Address parts, coordinates and formatted address of one picked suggestion. Closes the billing session. */
export async function placeDetails(placeId, sessionToken) {
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en&regionCode=in&sessionToken=${encodeURIComponent(sessionToken)}`;
  const j = await google(url, { headers: { 'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY, 'X-Goog-FieldMask': 'addressComponents,location,formattedAddress' } });
  return {
    components: (j.addressComponents || []).map((c) => ({ types: c.types || [], name: c.longText || '' })),
    lat: j.location?.latitude, lon: j.location?.longitude, formatted: j.formattedAddress || '',
  };
}

/** Address for a coordinate. */
export async function reverseGeocode(lat, lon) {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&language=en&region=in&key=${encodeURIComponent(process.env.GOOGLE_MAPS_API_KEY)}`;
  const j = await google(url);
  if (j.status && !['OK', 'ZERO_RESULTS'].includes(j.status)) throw new Error('Geocoding ' + j.status);
  const results = j.results || [];
  const components = results.flatMap((r) => (r.address_components || []).map((c) => ({ types: c.types || [], name: c.long_name || '' })));
  const best = results.find((r) => (r.address_components || []).some((c) => (c.types || []).includes('postal_code'))) || results[0];
  return { components: best ? (best.address_components || []).map((c) => ({ types: c.types || [], name: c.long_name || '' })) : [], all: components, formatted: best?.formatted_address || '' };
}

const pick = (components, ...types) => { for (const t of types) { const c = components.find((x) => x.types.includes(t)); if (c?.name) return c.name; } return ''; };

/** Area text from Google's parts: the neighbourhood and sub-locality, else the street, else the town. */
export function areaFrom(components) {
  const parts = [pick(components, 'neighborhood', 'sublocality_level_2', 'sublocality_level_3'), pick(components, 'sublocality_level_1', 'sublocality')].filter(Boolean);
  const unique = parts.filter((p, i) => parts.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i);
  return (unique.join(', ') || pick(components, 'route') || pick(components, 'locality')).slice(0, 120);
}
export const pinFrom = (components) => { const p = pick(components, 'postal_code').replace(/\s/g, ''); return /^[1-9]\d{5}$/.test(p) ? p : ''; };

/** Turns Google's parts into the form values. City and state always come from the PIN list; Google's town is kept only when it fits that PIN. */
export function shapeAddress({ components, lat, lon, area, source }) {
  const googlePin = pinFrom(components);
  const out = { ok: true, source, area: (area || areaFrom(components)).slice(0, 120), googlePin, pincode: googlePin, lat: Number.isFinite(lat) ? lat : null, lon: Number.isFinite(lon) ? lon : null, city: '', state: '', areas: [], needPin: false };
  const entry = googlePin ? lookupPin(googlePin) : null;
  if (!entry) { out.needPin = true; out.pincode = ''; return out; }
  out.city = cityFor(entry, pick(components, 'locality', 'administrative_area_level_3'));
  out.state = entry.state; out.areas = entry.areas;
  return out;
}
