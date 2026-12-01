// Re-checks prices and stock whenever the checkout opens or the bag changes.
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { computeTotals } from '@/lib/pricing';
import { loadLines, findDiscount } from '@/lib/checkout';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  await limit('quote:' + clientIp(req), 90, 600);
  const b = await readJson(req);
  const { commerce } = await getSettings();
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
