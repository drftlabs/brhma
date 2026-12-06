import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';
import { emailReminder } from '@/lib/email';
import { visitorsForSessions } from '@/lib/visitors-load';

export const dynamic = 'force-dynamic';

export const GET = route(async (req) => {
  await requireAdmin(req, 'abandoned');
  // A checkout counts as abandoned after 30 quiet minutes.
  const cutoff = new Date(Date.now() - 30 * 60e3).toISOString();
  const rows = must(await db().from('checkouts').select('*').is('recovered_order_id', null).lt('updated_at', cutoff).order('updated_at', { ascending: false }).limit(300));
  const visitors = await visitorsForSessions(rows.map((r) => r.session_id)).catch(() => new Map());
  const risk = new Map();
  try { for (const x of must(await db().from('checkout_risk').select('session_id,verdict,risk_version,reasons,token_shown,mode,address_known').in('session_id', rows.map((r) => r.session_id)))) risk.set(x.session_id, x); } catch { /* before migration 015 */ }
  return json({ rows: rows.map((r) => ({ ...r, visitor: visitors.get(r.session_id) || null, risk: risk.get(r.session_id) || null })) });
});
export const POST = route(async (req) => {
  await requireAdmin(req, 'abandoned');
  const { sessionId } = await readJson(req, 2000);
  const row = must(await db().from('checkouts').select('*').eq('session_id', String(sessionId)).maybeSingle());
  if (!row || row.recovered_order_id) throw new CheckoutError('This checkout is no longer abandoned.', 409);
  if (!row.email) throw new CheckoutError('No email address was entered. Use phone or WhatsApp.');
  // One reminder only, so shoppers are not pestered.
  if (row.reminder_sent_at) throw new CheckoutError('A reminder was already sent.', 409);
  const claimed = must(await db().from('checkouts').update({ reminder_sent_at: new Date().toISOString() }).eq('session_id', row.session_id).is('reminder_sent_at', null).select('session_id'));
  if (!claimed.length) throw new CheckoutError('A reminder was already sent.', 409);
  if (!(await emailReminder(row))) {
    await db().from('checkouts').update({ reminder_sent_at: null }).eq('session_id', row.session_id);
    throw new CheckoutError('The email could not be sent. Check the Resend settings.', 502);
  }
  return json({ ok: true });
});
export const DELETE = route(async (req) => {
  await requireAdmin(req, 'abandoned');
  must(await db().from('checkouts').delete().eq('session_id', String(new URL(req.url).searchParams.get('id'))).select('session_id'));
  return json({ ok: true });
});
