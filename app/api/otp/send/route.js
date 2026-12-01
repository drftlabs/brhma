import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit, allow } from '@/lib/http';
import { normalisePhone, isPhone } from '@/lib/validate';
import { CheckoutError } from '@/lib/pricing';
import { randomCode, hashCode } from '@/lib/tokens';
import { sendCodeOnWhatsApp, testMode } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  const phone = normalisePhone((await readJson(req)).phone);
  if (!isPhone(phone)) throw new CheckoutError('Enter a valid 10-digit mobile number.');
  await limit('otp-ip:' + clientIp(req), 10, 3600);
  const since = new Date(Date.now() - 3600e3).toISOString();
  const recent = must(await db().from('otp_codes').select('created_at').eq('phone', phone).gte('created_at', since).order('created_at', { ascending: false }));
  if (recent.length >= 5) throw new CheckoutError('Too many codes for this number. Try again in an hour or pay online.', 429);
  const wait = recent[0] ? 30 - Math.floor((Date.now() - new Date(recent[0].created_at)) / 1000) : 0;
  if (wait > 0) throw new CheckoutError(`Wait ${wait} seconds before asking for a new code.`, 429, { wait });
  // Stops two requests arriving together from both sending.
  if (!(await allow('otp-lock:' + phone, 1, 5))) throw new CheckoutError('A code is already being sent.', 429, { wait: 30 });

  const code = randomCode();
  const row = must(await db().from('otp_codes').insert({ phone, code_hash: hashCode(phone, code), expires_at: new Date(Date.now() + 600e3).toISOString() }).select('id').single());
  if (testMode()) return json({ ok: true, testCode: code });
  try {
    const messageId = await sendCodeOnWhatsApp(phone, code);
    if (messageId) await db().from('whatsapp_events').insert({ message_id: messageId, phone, status: 'accepted' });
  } catch (e) {
    await db().from('otp_codes').delete().eq('id', row.id); // so the customer is not locked out
    await db().from('rate_limits').delete().eq('key', 'otp-lock:' + phone);
    throw e;
  }
  return json({ ok: true });
});
