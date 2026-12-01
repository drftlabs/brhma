import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { computeTotals, CheckoutError } from '@/lib/pricing';
import { loadLines, findDiscount } from '@/lib/checkout';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  await limit('discount:' + clientIp(req), 20, 600);
  const b = await readJson(req);
  const lines = await loadLines(b.cart);
  const discount = await findDiscount(b.code);
  if (!discount) throw new CheckoutError('Enter a code.');
  const { commerce } = await getSettings();
  const t = computeTotals({ lines, discount, method: b.method === 'cod' && commerce.cod_enabled ? 'cod' : 'online', settings: commerce });
  return json({ code: discount.code, totals: t });
});
