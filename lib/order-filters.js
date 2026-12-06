// One set of filters for the order list and the order export, so the file matches what is on screen.
import { fromLocal, DAY } from './ranges';
import { CheckoutError } from './pricing';

const STATUSES = ['paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'rto', 'refused', 'pending_payment'];

export function orderFilters(q, p) {
  const status = p.get('status');
  if (status && status !== 'all') { if (STATUSES.includes(status)) q = q.eq('status', status); else throw new CheckoutError('Unknown status.', 422); }
  else if (!status) q = q.neq('status', 'pending_payment');
  if (p.get('edited') === '1') q = q.not('edited_at', 'is', null);
  if (p.get('risky') === '1') q = q.eq('risk_verdict', 'risky');
  if (p.get('repeat') === '1') q = q.eq('repeat_order', true);
  const method = p.get('method');
  if (method === 'online' || method === 'cod') q = q.eq('payment_method', method);
  const day = (key) => { const v = p.get(key); if (!v) return null; const ms = fromLocal(v); if (ms === null) throw new CheckoutError('Enter a valid date.', 422); return ms; };
  const from = day('from'); const to = day('to');
  if (from !== null && to !== null && to < from) throw new CheckoutError('The end date is before the start date.', 422);
  if (from !== null) q = q.gte('created_at', new Date(from).toISOString());
  if (to !== null) q = q.lt('created_at', new Date(to + DAY).toISOString()); // the whole end day, India time
  // Search text is reduced to safe characters before it goes into the filter.
  const term = String(p.get('q') || '').replace(/[^\p{L}\p{N}@._+ -]/gu, '').trim().slice(0, 60);
  if (term) q = q.or(['order_number', 'name', 'email', 'phone'].map((c) => `${c}.ilike."%${term}%"`).join(','));
  return q;
}
