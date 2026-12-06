// Rules for what staff may do to an order. Pure, so they can be tested.
import { CheckoutError } from './pricing';

const stop = (m) => { throw new CheckoutError(m, 409); };
const closed = (o) => ['cancelled', 'refunded', 'rto', 'refused'].includes(o.status);

/** Returns the database changes for one staff action. Cancelling is handled by the SQL function. */
export function planAction(o, action, input = {}, now = new Date().toISOString()) {
  const times = (k) => ({ ...(o.stage_times || {}), [k]: o.stage_times?.[k] || now });
  if (action === 'note') return { changes: { notes: String(input.notes || '').slice(0, 4000) } };
  if (o.status === 'pending_payment') stop('This order has not been paid or confirmed yet.');
  if (action === 'stage') {
    if (closed(o)) stop('This order is closed.');
    if (!['confirmed', 'packed', 'out_for_delivery'].includes(input.stage)) stop('Choose a valid stage.');
    if (o.status === 'delivered') stop('This order is already delivered.');
    if (input.stage === 'out_for_delivery' && o.status !== 'shipped') stop('Mark it as shipped first.');
    if (input.stage !== 'out_for_delivery' && o.status === 'shipped') stop('This order has already shipped.');
    const status = input.stage === 'packed' ? 'processing' : o.status;
    return { changes: { stage: input.stage, status, stage_times: times(input.stage) } };
  }
  if (action === 'ship') {
    if (closed(o) || o.status === 'delivered') stop('This order cannot be shipped.');
    const courier = String(input.courier || '').trim().slice(0, 80);
    const tracking_number = String(input.trackingNumber || '').trim().slice(0, 80);
    const tracking_url = String(input.trackingUrl || '').trim().slice(0, 500);
    if (!courier || !tracking_number) stop('Enter the courier name and the AWB / tracking number.');
    if (!/^https?:\/\/\S+$/i.test(tracking_url)) stop('Enter the tracking link, starting with https://');
    const first = o.status !== 'shipped';
    return { changes: { status: 'shipped', stage: 'shipped', courier, tracking_number, tracking_url, shipped_at: o.shipped_at || now, stage_times: times('shipped') }, email: first || input.resend ? 'shipped' : null };
  }
  if (action === 'deliver') {
    if (closed(o)) stop('This order is closed.');
    if (o.status === 'delivered') stop('Already marked as delivered.');
    if (o.status !== 'shipped') stop('Mark it as shipped first.');
    return { changes: { status: 'delivered', stage: 'delivered', delivered_at: now, stage_times: times('delivered') }, email: 'delivered' };
  }
  if (action === 'collect_cod') {
    if (o.payment_method !== 'cod') stop('This is not a cash on delivery order.');
    if (closed(o)) stop('This order is closed.');
    if (o.cod_collected_at) stop('Already marked as collected.');
    if (!['shipped', 'delivered'].includes(o.status)) stop('Cash can be marked collected after the order ships.');
    return { changes: { cod_collected_at: now, amount_paid: o.total } };
  }
  if (action === 'rto' || action === 'refused') {
    // The parcel came back (RTO) or the customer refused it at the door. The reason is kept because the risk rules and report depend on it.
    if (o.status !== 'shipped') stop('Only a shipped order can be marked ' + (action === 'rto' ? 'RTO' : 'refused') + '.');
    const reason = String(input.reason || '').trim().slice(0, 300);
    if (!reason) stop('Enter the reason.');
    return { changes: { status: action, rto_reason: reason, rto_at: now } };
  }
  if (action === 'refund') {
    if (o.status === 'refunded') stop('Already marked as refunded.');
    if (!['cancelled', 'delivered', 'rto', 'refused'].includes(o.status)) stop('Cancel the order first, or mark it delivered if this is a return.');
    if (!(o.amount_paid > 0)) stop('Nothing was paid on this order.');
    return { changes: { status: 'refunded', refunded_at: now, token_refund_due: false } };
  }
  return stop('Unknown action.');
}
