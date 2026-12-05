import { bundleDiscount } from '@/lib/bundle';
import { db, must, hasSupabase } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { loadLines } from '@/lib/checkout';
import { isEmail, isPhone, normalisePhone } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  if (!hasSupabase()) return json({ ok: false });
  await limit('abandon:' + clientIp(req), 60, 600);
  const b = await readJson(req, 20000);
  const sid = String(b.sessionId || '');
  const email = String(b.email || '').trim().toLowerCase();
  const phone = normalisePhone(b.phone);
  if (!/^[\w-]{8,64}$/.test(sid) || (!isEmail(email) && !isPhone(phone))) return json({ ok: false });
  const lines = await loadLines(b.cart);
  const row = { session_id: sid, name: String(b.name || '').slice(0, 80), email: isEmail(email) ? email : null, phone: isPhone(phone) ? phone : null,
    cart: lines, value: lines.reduce((s, l) => s + l.price * l.qty, 0) - bundleDiscount(lines), updated_at: new Date().toISOString(), whatsapp_optin: b.whatsappOptin === true && isPhone(phone) };
  const old = must(await db().from('checkouts').select('recovered_order_id').eq('session_id', sid).maybeSingle());
  if (old?.recovered_order_id) row.recovered_order_id = null; // a new bag after an earlier order
  must(await db().from('checkouts').upsert(row, { onConflict: 'session_id' }).select('session_id'));
  return json({ ok: true });
});
