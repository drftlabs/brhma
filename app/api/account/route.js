import { db, must } from '@/lib/supabase-admin';
import { route, json } from '@/lib/http';
import { currentUser } from '@/lib/supabase-server';
import { publicOrder } from '@/lib/public-order';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  const user = await currentUser();
  if (!user) return json({ user: null });
  const base = () => db().from('orders').select('*').neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(50);
  const mine = must(await base().eq('user_id', user.id));
  // Guest orders are matched by email only once the address is confirmed. Keep "Confirm email" ON in Supabase.
  const guest = user.email_confirmed_at ? must(await base().eq('email', user.email.toLowerCase())) : [];
  const all = [...new Map([...mine, ...guest].map((o) => [o.id, o])).values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const wish = must(await db().from('wishlist').select('product:products(id,slug,name,price,images,active)').eq('user_id', user.id));
  return json({ user: { email: user.email }, orders: all.map(publicOrder), wishlist: wish.map((w) => w.product).filter((p) => p?.active) });
});
