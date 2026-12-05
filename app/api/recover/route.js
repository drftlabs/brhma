import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { readRecoveryToken } from '@/lib/tokens';
import { CheckoutError } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

/** The "come back to your bag" link: returns the saved bag and the reminder discount code, so checkout can be rebuilt on any phone. */
export const POST = route(async (req) => {
  await limit('recover:' + clientIp(req), 20, 600);
  const { token } = await readJson(req, 2000);
  const sid = readRecoveryToken(token);
  if (!sid) throw new CheckoutError('This link is not valid.', 404);
  const c = must(await db().from('checkouts').select('cart,recovered_order_id,recovery_code').eq('session_id', sid).maybeSingle());
  if (!c || !Array.isArray(c.cart) || !c.cart.length) throw new CheckoutError('This bag is no longer saved.', 404);
  if (c.recovered_order_id) throw new CheckoutError('This order was already placed. Thank you!', 409);
  return json({ cart: c.cart.map((l) => ({ productId: l.productId, slug: l.slug, name: l.name, image: l.image, price: l.price, size: l.size, color: l.color || '', qty: l.qty, max: 10, bundle: l.bundle || '' })), code: c.recovery_code || '' });
});
