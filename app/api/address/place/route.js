import { route, json, readJson } from '@/lib/http';
import { placeDetails, shapeAddress } from '@/lib/google-address';
import { guard, needGoogle, validSession, withPin, deliveryLists, pinFlags } from '@/lib/address-api';

export const dynamic = 'force-dynamic';

// The customer picked a suggestion: one Place Details call fills area, PIN, city, state and keeps the coordinates.
export const POST = route(async (req) => {
  const b = await readJson(req, 2000);
  const id = String(b.id || '');
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(id) || !validSession(b.session)) return json({ ok: false }, 400);
  needGoogle();
  await guard(req, 'place', 60, 600);
  try {
    const d = await placeDetails(id, b.session);
    const label = String(b.label || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    let shaped = await withPin(shapeAddress({ ...d, area: label, source: 'google' }), d.components);
    if (shaped.pincode) shaped = { ...shaped, ...pinFlags(shaped.pincode, await deliveryLists()) };
    return json(shaped);
  } catch (e) { console.error('address place', e.message); return json({ ok: false }); }
});
