// Order spreadsheet layouts. Pure code.
import { toCsv } from './csv';
import { paymentState, amountDue } from './pricing';

const stamp = (t) => (t ? new Date(new Date(t).getTime() + 330 * 60000).toISOString().slice(0, 16).replace('T', ' ') : '');
const ORDER = [['order_number', 'Order'], ['placed_date', 'Order date (IST)'], ['placed_time', 'Order time (IST)'], ['status', 'Status'], ['stage', 'Stage'], ['payment_method', 'Method'], ['payment', 'Payment'], ['name', 'Customer'], ['email', 'Email'], ['phone', 'Phone'], ['address', 'Address'], ['landmark', 'Landmark'], ['city', 'City'], ['state', 'State'], ['pincode', 'PIN code'], ['address_check', 'Address check']];
const MONEY = [['subtotal', 'Items value'], ['discount_code', 'Discount code'], ['discount_amount', 'Discount'], ['bundle_discount', 'Element combo discount'], ['prepaid_discount', 'Prepaid discount'], ['shipping', 'Shipping'], ['cod_fee', 'COD charge'], ['total', 'Order total'], ['amount_paid', 'Money received'], ['due', 'Still due']];
const REST = [['courier', 'Courier'], ['tracking_number', 'Tracking number'], ['tracking_url', 'Tracking link'], ['phone_confirmed', 'Phone confirmed'], ['razorpay_order_id', 'Razorpay order'], ['razorpay_payment_id', 'Razorpay payment'], ['paid', 'Paid at'], ['shipped', 'Shipped at'], ['delivered', 'Delivered at'], ['cod_collected', 'COD collected at'], ['cancelled', 'Cancelled at'], ['cancel_reason', 'Cancel reason'], ['refunded', 'Refunded at'], ['notes', 'Staff notes']];
const ITEM = [['item_name', 'Item'], ['item_size', 'Size'], ['item_qty', 'Quantity'], ['item_price', 'Unit price'], ['item_value', 'Item value']];

const flat = (o) => {
  const placed = stamp(o.created_at);
  return { ...o, placed_date: placed.slice(0, 10), placed_time: placed.slice(11), payment: paymentState(o), due: o.status === 'pending_payment' ? 0 : amountDue(o), phone_confirmed: o.phone_verified ? 'yes' : 'no', address_check: o.address_check_result === 'flag' ? 'CHECK: ' + (o.address_check_reasons || []).map((r) => r.text).join(' ') : o.address_check_result === 'pass' ? 'ok' : '', paid: stamp(o.paid_at), shipped: stamp(o.shipped_at), delivered: stamp(o.delivered_at), cod_collected: stamp(o.cod_collected_at), cancelled: stamp(o.cancelled_at), refunded: stamp(o.refunded_at) };
};
/** layout "orders": one row per order. layout "items": one row per item; order totals appear on its first row only. */
export function ordersCsv(orders, layout = 'orders') {
  if (layout !== 'items') {
    const columns = [...ORDER, ['pieces', 'Pieces'], ['items_text', 'Items'], ...MONEY, ...REST];
    return toCsv(columns, orders.map((o) => ({ ...flat(o), pieces: (o.items || []).reduce((s, i) => s + i.qty, 0), items_text: (o.items || []).map((i) => `${i.name} size ${i.size} x${i.qty}`).join('; ') })));
  }
  const rows = orders.flatMap((o) => {
    const base = flat(o);
    return (o.items || []).map((i, n) => ({ ...base, ...(n ? Object.fromEntries(MONEY.map(([k]) => [k, ''])) : {}), item_name: i.name, item_size: i.size, item_qty: i.qty, item_price: i.price, item_value: i.qty * i.price }));
  });
  return toCsv([...ORDER, ...ITEM, ...MONEY, ...REST], rows);
}
