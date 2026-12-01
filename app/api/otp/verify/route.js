import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { normalisePhone, isPhone } from '@/lib/validate';
import { CheckoutError } from '@/lib/pricing';
import { hashCode, safeEqual, signOtpToken } from '@/lib/tokens';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  const b = await readJson(req);
  const phone = normalisePhone(b.phone); const code = String(b.code || '');
  if (!isPhone(phone) || !/^\d{4}$/.test(code)) throw new CheckoutError("That code isn't right");
  await limit('otpv-ip:' + clientIp(req), 40, 3600);
  const row = must(await db().from('otp_codes').select('*').eq('phone', phone).is('consumed_at', null).order('created_at', { ascending: false }).limit(1))[0];
  if (!row || row.verified || new Date(row.expires_at) < new Date()) throw new CheckoutError('That code has expired. Ask for a new one.', 400, { expired: true });
  const ok = must(await db().rpc('otp_take_attempt', { p_id: row.id, p_max: 5 }));
  if (!ok) throw new CheckoutError('Too many wrong tries. Ask for a new code.', 429, { expired: true });
  if (!safeEqual(row.code_hash, hashCode(phone, code))) throw new CheckoutError("That code isn't right");
  must(await db().from('otp_codes').update({ verified: true }).eq('id', row.id).select('id'));
  return json({ ok: true, token: signOtpToken(phone, row.id) });
});
