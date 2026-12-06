import { route, json } from '@/lib/http';
import { isPin } from '@/lib/validate';
import { lookupPin } from '@/lib/pin-lookup';
import { checkServiceability, sfxConfig } from '@/lib/shadowfax';
import { guard, deliveryLists, pinFlags } from '@/lib/address-api';
import { getSettings } from '@/lib/settings';
import { codFor } from '@/lib/cod-load';

export const dynamic = 'force-dynamic';

// PIN to city, state and areas, from the India Post list saved in the site. No outside call.
export const GET = route(async (req) => {
  const pin = new URL(req.url).searchParams.get('pin');
  if (!isPin(pin)) return json({ ok: false }, 400);
  await guard(req, 'pin', 240, 600);
  const e = lookupPin(pin);
  if (!e) return json({ ok: false, unknown: true });
  const lists = await deliveryLists();
  const flags = pinFlags(pin, lists);
  // Cash on delivery for this PIN: the admin lists first, then Shadowfax when it is set up (answers are remembered for 24 hours by default).
  // The checkout shows the answer; the order route asks again and enforces it.
  const cod = await codFor(pin, (await getSettings().catch(() => ({ commerce: {} }))).commerce, { lists }).catch(() => null);
  if (cod) flags.codOk = cod.available;
  // SHADOWFAX_ENFORCE=1 makes the courier's "cannot deliver" stop every order to the PIN, not only cash on delivery.
  if (sfxConfig().enforce) {
    const courier = await checkServiceability([pin]).then((r) => r.results[pin]?.serviceable ?? null).catch(() => null);
    if (courier === false) flags.serviceable = false;
  }
  return json({ ok: true, city: e.city, state: e.state, areas: e.areas, ...flags });
});
