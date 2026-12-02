// Server-only: reads visitors and attaches names and orders. Pages of 50, never the whole table.
import { db, must } from './supabase-admin';
import { chunks, visitorView } from './visitors';
import { getSettings } from './settings';

const ORDER_COLS = 'id,order_number,name,created_at,session_id,status';

/** Orders and abandoned checkouts of the given visitors, read in small groups so the request address stays short. */
export async function attach(rows) {
  const sessions = [...new Set(rows.flatMap((v) => v.session_ids || []))];
  const groups = chunks(sessions, 100);
  const [orders, checkouts, settings] = await Promise.all([
    Promise.all(groups.map(async (g) => must(await db().from('orders').select(ORDER_COLS).in('session_id', g).neq('status', 'pending_payment')))),
    Promise.all(groups.map(async (g) => must(await db().from('checkouts').select('session_id,name').in('session_id', g)))),
    getSettings(),
  ]);
  const recordingsUrl = settings.store.clarity_recordings_url || '';
  const allOrders = orders.flat(); const allCheckouts = checkouts.flat();
  return rows.map((v) => visitorView(v, { orders: allOrders, checkouts: allCheckouts, recordingsUrl }));
}

/** The visitor behind one or more session ids (order page, abandoned checkouts). Returns Map sessionId -> view. */
export async function visitorsForSessions(sessionIds) {
  const ids = [...new Set(sessionIds.filter(Boolean))];
  const found = [];
  for (const g of chunks(ids, 50)) found.push(...must(await db().from('visitors').select('*').overlaps('session_ids', g)));
  if (!found.length) return new Map();
  const views = await attach(found);
  const map = new Map();
  found.forEach((v, i) => { for (const s of v.session_ids || []) if (ids.includes(s)) map.set(s, views[i]); });
  return map;
}
