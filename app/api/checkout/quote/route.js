// Re-checks prices and stock whenever the checkout opens or the bag changes.
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { computeTotals } from '@/lib/pricing';
import { loadLines, findDiscount } from '@/lib/checkout';
import { saveCheckoutRisk } from '@/lib/risk-load';
import { db } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  await limit('quote:' + clientIp(req), 90, 600);
  const b = await readJson(req);
  const { commerce } = await getSettings();
  // The first quote after the checkout page opens is the time the checkout was opened (used by the "fast to checkout" rule).
  // Only the first opening of a visit counts, so coming back later does not hide a fast first visit.
  if (b.opened === true) {
    const sid = String(b.sessionId || '');
    const had = /^[\w-]{8,64}$/.test(sid) ? await db().from('checkout_risk').select('opened_at').eq('session_id', sid).maybeSingle().then((r) => r.data?.opened_at || null, () => null) : null;
    if (!had) await saveCheckoutRisk(sid, { opened_at: new Date().toISOString(), visitor_id: String(b.visitorId || '').slice(0, 64) || undefined }).catch(() => {});
  }
  const lines = await loadLines(b.cart);
  let discount = null; let discountError = '';
  try {
    discount = await findDiscount(b.discountCode);
    if (discount) computeTotals({ lines, discount, settings: commerce });
  } catch (e) { discount = null; discountError = e.message; }
  const method = b.method === 'cod' && commerce.cod_enabled ? 'cod' : 'online';
  return json({ lines, discountError, discountCode: discount?.code || '', totals: computeTotals({ lines, discount, method, settings: commerce }),
    online: computeTotals({ lines, discount, method: 'online', settings: commerce }),
    cod: commerce.cod_enabled ? computeTotals({ lines, discount, method: 'cod', settings: commerce }) : null });
});
