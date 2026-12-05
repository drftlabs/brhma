// The only order fields a customer ever receives.
import { paymentState, amountDue } from './pricing';
const STEPS = [['placed', 'Order placed'], ['confirmed', 'Confirmed'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered']];
export function timeline(o) {
  const at = STEPS.findIndex(([k]) => k === o.stage);
  let steps = STEPS.map(([k, label], i) => ({ key: k, label, done: i <= at, at: o.stage_times?.[k] || null }));
  if (o.status === 'cancelled' || o.status === 'refunded') {
    steps = steps.filter((s) => s.done);
    if (o.cancelled_at) steps.push({ key: 'cancelled', label: 'Cancelled', done: true, at: o.cancelled_at });
    if (o.status === 'refunded') steps.push({ key: 'refunded', label: 'Refunded', done: true, at: o.refunded_at });
  }
  return steps;
}
export function publicOrder(o) {
  return {
    orderNumber: o.order_number, status: o.status, createdAt: o.created_at, steps: timeline(o),
    items: o.items.map((i) => ({ name: i.name, size: i.size, color: i.color, qty: i.qty, price: i.price, image: i.image, combo: Boolean(i.bundle) })),
    subtotal: o.subtotal, bundleDiscount: o.bundle_discount || 0, discount: o.discount_amount, prepaidDiscount: o.prepaid_discount || 0, shipping: o.shipping, codFee: o.cod_fee, total: o.total, amountPaid: o.amount_paid,
    payment: paymentState(o), due: amountDue(o), courier: o.courier, trackingNumber: o.tracking_number,
    trackingUrl: /^https?:\/\//i.test(o.tracking_url || '') ? o.tracking_url : null,
    address: { name: o.name, address: o.address, landmark: o.landmark, city: o.city, state: o.state, pincode: o.pincode,
      // The pinned spot, when the address came from the customer's location or a Google suggestion.
      mapUrl: Number.isFinite(Number(o.latitude)) && o.latitude != null && o.longitude != null ? `https://www.google.com/maps/search/?api=1&query=${Number(o.latitude)},${Number(o.longitude)}` : null },
  };
}
