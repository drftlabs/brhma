import PageShell from '@/components/store/PageShell';
import OrderView from '@/components/store/OrderView';
import SuccessEffects from '@/components/store/SuccessEffects';
import PurchasePixel from '@/components/store/PurchasePixel';
import { ClarityOrder } from '@/components/store/Clarity';
import { TrackLink } from '@/components/store/FooterLinks';
import { db, hasSupabase } from '@/lib/supabase-admin';
import { orderKey, safeEqual } from '@/lib/tokens';
import { publicOrder } from '@/lib/public-order';

// Personal page: never cached.
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Order confirmation', robots: { index: false }, referrer: 'no-referrer' };

export default async function Success({ searchParams }) {
  const query = await searchParams;
  const number = String(query.o || '');
  const key = String(query.k || '');
  let order = null;
  // The signed key means only the buyer's link can show the order.
  if (hasSupabase() && number && key && safeEqual(key, orderKey(number))) {
    const { data } = await db().from('orders').select('*').eq('order_number', number).maybeSingle();
    order = data;
  }
  if (!order) {
    return <PageShell title="Order not shown"><p>Use Track order with your order number and email or phone.</p><TrackLink className="s-btn" /></PageShell>;
  }
  const confirmed = order.status !== 'pending_payment';
  return (
    <PageShell title={confirmed ? 'Thank you. Your order is in.' : 'Confirming your payment.'}>
      <SuccessEffects confirmed={confirmed} />
      {confirmed && <ClarityOrder orderNumber={order.order_number} />}
      {confirmed && <PurchasePixel orderNumber={order.order_number} total={order.total} items={order.items.map((i) => ({ id: i.slug, price: i.price, qty: i.qty }))} />}
      <p>{confirmed ? `We have sent the details to ${order.email}.` : 'This can take a minute. Do not pay again. This page checks automatically.'}</p>
      {confirmed ? <OrderView order={publicOrder(order)} /> : <p className="s-card">Order {order.order_number}</p>}
      <p><a className="s-btn s-full" href={'/track?o=' + encodeURIComponent(order.order_number)}>Track order</a></p>
      <p style={{ textAlign: 'center' }}><a href="/">Back to the shop</a></p>
    </PageShell>
  );
}
