import { db, must } from './supabase-admin';
import { buildLines, CheckoutError } from './pricing';

export async function loadLines(cart) {
  if (!Array.isArray(cart) || !cart.length) throw new CheckoutError('Your bag is empty.');
  const ids = [...new Set(cart.map((c) => String(c.productId)))];
  if (ids.length > 20 || ids.some((i) => !/^[0-9a-f-]{36}$/i.test(i))) throw new CheckoutError('Your bag is out of date. Remove the items and add them again.', 409);
  const products = must(await db().from('products').select('id,slug,name,price,images,sizes,colors,active,content').in('id', ids));
  return buildLines(cart, products);
}
export async function findDiscount(code) {
  const clean = String(code || '').trim().toUpperCase().slice(0, 40);
  if (!clean) return null;
  const d = must(await db().from('discounts').select('*').eq('code', clean).maybeSingle());
  if (!d) throw new CheckoutError('That code is not valid.');
  return d;
}
