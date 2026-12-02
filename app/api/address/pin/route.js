import { route, json } from '@/lib/http';
import { isPin } from '@/lib/validate';
import { lookupPin } from '@/lib/pin-lookup';
import { guard, deliveryLists, pinFlags } from '@/lib/address-api';

export const dynamic = 'force-dynamic';

// PIN to city, state and areas, from the India Post list saved in the site. No outside call.
export const GET = route(async (req) => {
  const pin = new URL(req.url).searchParams.get('pin');
  if (!isPin(pin)) return json({ ok: false }, 400);
  await guard(req, 'pin', 240, 600);
  const e = lookupPin(pin);
  if (!e) return json({ ok: false, unknown: true });
  return json({ ok: true, city: e.city, state: e.state, areas: e.areas, ...pinFlags(pin, await deliveryLists()) });
});
