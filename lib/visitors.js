// Visitor list helpers (pure). One row per visitor; names are looked up from orders and abandoned checkouts when the list is read.
import { actionLabel, clarityLinks, visitorLabel } from './clarity';

export const PAGE_SIZE = 50;
export const sourceOf = (v) => {
  if (v.utm_source) return v.utm_source;
  if (v.referrer) { try { return new URL(v.referrer).hostname.replace(/^www\./, ''); } catch { return v.referrer.slice(0, 40); } }
  return 'Direct';
};
export const chunks = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
const gap = (a, b) => (a && b && new Date(b) >= new Date(a) ? Math.round((new Date(b) - new Date(a)) / 1000) : null);

/**
 * v: visitors row. orders: confirmed orders of this visitor ({id, order_number, name, created_at, session_id}).
 * checkouts: abandoned-checkout rows of this visitor ({name, session_id}).
 */
export function visitorView(v, { orders = [], checkouts = [], recordingsUrl = '', now = Date.now() } = {}) {
  const sessions = new Set(v.session_ids || []);
  const mine = orders.filter((o) => sessions.has(o.session_id)).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const firstOrder = mine[0] || null;
  const named = mine.find((o) => o.name) || checkouts.find((c) => c.name && sessions.has(c.session_id));
  const links = clarityLinks({ recordingsUrl, visitorId: v.visitor_id, clarityUser: v.clarity_user, lastSeen: v.last_seen, now });
  return {
    id: v.visitor_id, number: v.number, label: visitorLabel(v.number),
    name: named?.name || '', orderId: mine[mine.length - 1]?.id || null,
    firstSeen: v.first_seen, lastSeen: v.last_seen, landing: v.landing_path || '', seconds: v.seconds, pages: v.pages,
    lastAction: v.last_action || 'other', lastActionText: actionLabel(v.last_action, v.last_action_detail),
    source: sourceOf(v), device: v.device || '', city: v.city || '',
    orders: mine.map((o) => ({ id: o.id, number: o.order_number })), ordered: Boolean(mine.length || v.ordered_at),
    timeline: {
      firstSeen: v.first_seen, landing: v.landing_path || '',
      secondsToFirstBag: gap(v.first_seen, v.first_cart_at),
      secondsCheckoutToOrder: firstOrder ? gap(v.checkout_at, firstOrder.created_at) : null,
      lastAction: actionLabel(v.last_action, v.last_action_detail),
    },
    clarity: links,
  };
}

export const duration = (s) => (s == null ? '—' : s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);

export const VISITOR_CSV = [
  ['label', 'Visitor'], ['name', 'Name'], ['first', 'First seen (IST)'], ['last', 'Last seen (IST)'], ['landing', 'Landing page'], ['time', 'Time on site'], ['pages', 'Pages viewed'],
  ['action', 'Last action'], ['source', 'Source'], ['device', 'Device'], ['orders', 'Orders'], ['visitor_id', 'Visitor id (paste into Clarity filter)'], ['clarity_user', 'Clarity user id'],
];
