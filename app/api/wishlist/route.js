import { db } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { currentUser } from '@/lib/supabase-server';
import { CheckoutError } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  const user = await currentUser();
  if (!user) throw new CheckoutError('Sign in to save your wishlist.', 401);
  const { productId, on } = await readJson(req);
  const q = db().from('wishlist');
  const { error } = on ? await q.upsert({ user_id: user.id, product_id: productId }) : await q.delete().match({ user_id: user.id, product_id: productId });
  if (error) throw new CheckoutError('Could not update the wishlist.');
  return json({ ok: true });
});
