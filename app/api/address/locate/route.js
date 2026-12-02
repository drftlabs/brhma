import { route, json, readJson } from '@/lib/http';
import { reverseGeocode, shapeAddress, pinFrom, areaFrom, inIndia } from '@/lib/google-address';
import { guard, needGoogle, deliveryLists, pinFlags } from '@/lib/address-api';

export const dynamic = 'force-dynamic';

// "Use current location": the browser sends coordinates, the server asks Google which address they are.
export const POST = route(async (req) => {
  const b = await readJson(req, 500);
  const lat = Number(b.lat); const lon = Number(b.lon);
  if (!inIndia(lat, lon)) return json({ ok: false, outside: true });
  needGoogle();
  await guard(req, 'locate', 30, 600);
  try {
    const g = await reverseGeocode(lat, lon);
    const comps = g.components;
    const pin = pinFrom(comps) || pinFrom(g.all);
    const withCode = pin && !pinFrom(comps) ? [...comps, { types: ['postal_code'], name: pin }] : comps;
    let shaped = shapeAddress({ components: withCode, lat, lon, area: areaFrom(comps) || areaFrom(g.all), source: 'gps' });
    if (shaped.pincode) shaped = { ...shaped, ...pinFlags(shaped.pincode, await deliveryLists()) };
    return json(shaped);
  } catch (e) { console.error('address locate', e.message); return json({ ok: false }); }
});
