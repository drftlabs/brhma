import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson } from '@/lib/http';
import { requireAdmin } from '@/lib/admin-auth';
import { CheckoutError } from '@/lib/pricing';

export const dynamic = 'force-dynamic';

/** Staff mark a phone number as Trusted or Always-token, or clear the mark (flag: null). */
export const POST = route(async (req) => {
  const admin = await requireAdmin(req, 'customers', 'orders');
  const b = await readJson(req, 1000);
  const phone = String(b.phone || '');
  if (!/^[6-9]\d{9}$/.test(phone)) throw new CheckoutError('Enter a valid phone number.', 422);
  const flag = ['trusted', 'always_token'].includes(b.flag) ? b.flag : null;
  if (flag) must(await db().from('risk_flags').upsert({ phone, flag, set_by: String(admin.name || admin.user_id || 'staff') }, { onConflict: 'phone' }).select('phone'));
  else must(await db().from('risk_flags').delete().eq('phone', phone).select('phone'));
  return json({ ok: true, flag });
});
