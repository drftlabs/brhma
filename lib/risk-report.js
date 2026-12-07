// Pure helpers for the "Risky checkouts" tab and the Risk report, so they can be tested.
export const TOKEN_STATES = { shown: 'Shown, not paid', paid: 'Paid, order confirmed', prepaid: 'Chose prepaid instead', abandoned: 'Abandoned', shadow: 'Would have been asked (Flag only mode)' };
export const OUTCOMES = { delivered: 'Delivered', rto: 'RTO', refused: 'Refused', cancelled: 'Cancelled' };
const QUIET_MS = 30 * 60e3;

/** Where one risky checkout ended up. `order` is the saved order if there is one. */
export function tokenStateOf(row, order, now = Date.now()) {
  if (!row.token_shown) return row.verdict === 'risky' && row.mode === 'shadow' ? 'shadow' : null;
  if (order) {
    if (order.status !== 'pending_payment' && order.payment_method === 'cod' && order.token_required && Number(order.amount_paid) >= Number(order.token_amount)) return 'paid';
    if (order.payment_method === 'online' && order.status !== 'pending_payment') return 'prepaid';
    if (order.payment_method === 'online') return now - new Date(row.updated_at).getTime() > QUIET_MS ? 'abandoned' : 'shown';
  }
  return now - new Date(row.updated_at).getTime() > QUIET_MS ? 'abandoned' : 'shown';
}
export function outcomeOf(order) {
  if (!order) return '';
  if (order.status === 'delivered') return 'delivered';
  if (order.status === 'rto') return 'rto';
  if (order.status === 'refused') return 'refused';
  if (['cancelled', 'refunded'].includes(order.status)) return 'cancelled';
  return '';
}

const pct = (n, d) => (d ? Math.round((n * 1000) / d) / 10 : null);
/** Normal against Risky: how many chose prepaid, paid the token, were delivered, came back. Only confirmed orders count. */
export function riskReport(orders) {
  const out = {};
  for (const verdict of ['normal', 'risky']) {
    const list = orders.filter((o) => o.risk_verdict === verdict && o.status !== 'pending_payment');
    const decided = list.filter((o) => ['delivered', 'rto', 'refused'].includes(o.status)).length;
    const count = (f) => list.filter(f).length;
    out[verdict] = {
      orders: list.length,
      prepaidPct: pct(count((o) => o.payment_method === 'online'), list.length),
      tokenPaidPct: pct(count((o) => o.payment_method === 'cod' && o.token_required && Number(o.amount_paid) >= Number(o.token_amount)), list.length),
      deliveredPct: pct(count((o) => o.status === 'delivered'), list.length),
      // RTO and refusals are measured against orders whose outcome is known, because shipped orders have no outcome yet.
      rtoPct: pct(count((o) => o.status === 'rto' || o.status === 'refused'), decided),
      outcomesKnown: decided,
    };
  }
  return out;
}
