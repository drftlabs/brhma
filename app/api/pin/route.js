import { route, json } from '@/lib/http';
import { isPin } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  const pin = new URL(req.url).searchParams.get('pin');
  if (!isPin(pin)) return json({ ok: false }, 400);
  try {
    const res = await fetch('https://api.postalpincode.in/pincode/' + pin, { signal: AbortSignal.timeout(5000), next: { revalidate: 86400 } });
    const po = (await res.json())?.[0]?.PostOffice?.[0];
    return json(po ? { ok: true, city: po.District, state: po.State } : { ok: false });
  } catch { return json({ ok: false }); } // City and State stay editable
});
