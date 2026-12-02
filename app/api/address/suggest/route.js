import { route, json } from '@/lib/http';
import { suggest } from '@/lib/google-address';
import { guard, needGoogle, validSession } from '@/lib/address-api';

export const dynamic = 'force-dynamic';

// Area suggestions. Only called by the form after 3 typed letters and a pause, never on focus.
export const GET = route(async (req) => {
  const q = new URL(req.url).searchParams;
  const input = String(q.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (input.length < 3 || !validSession(q.get('s'))) return json({ ok: false, items: [] }, 400);
  needGoogle();
  await guard(req, 'suggest', 120, 600);
  try { return json({ ok: true, items: await suggest(input, q.get('s')) }); } catch (e) { console.error('address suggest', e.message); return json({ ok: false, items: [] }); }
});
