import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { CheckoutError } from '@/lib/pricing';
import { normalisePhone } from '@/lib/validate';
import { publicOrder } from '@/lib/public-order';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  await limit('track:' + clientIp(req), 10, 600);
  const b = await readJson(req);
  const number = String(b.orderNumber || '').trim().toUpperCase().slice(0, 30);
  const contact = String(b.contact || '').trim().toLowerCase().slice(0, 120);
  if (!number || !contact) throw new CheckoutError('Enter your order number and your email or phone.');
  await limit('track-o:' + number, 10, 600);
  const o = must(await db().from('orders').select('*').eq('order_number', number).maybeSingle());
  const match = o && o.status !== 'pending_payment' && (contact.includes('@') ? o.email.toLowerCase() === contact : o.phone === normalisePhone(contact));
  if (!match) throw new CheckoutError('No order matches those details.', 404);
  return json({ order: publicOrder(o) });
});
