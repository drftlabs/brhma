import { db, must } from '@/lib/supabase-admin';
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { CheckoutError } from '@/lib/pricing';
import { isEmail } from '@/lib/validate';
import { sendEmail, emailMessageCopy } from '@/lib/email';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  await limit('msg:' + clientIp(req), 5, 3600);
  const b = await readJson(req, 8000);
  if (b.website) return json({ ok: true }); // honeypot
  const s = (v, n) => String(v || '').trim().slice(0, n);
  const row = { kind: b.kind === 'complaint' ? 'complaint' : 'contact', name: s(b.name, 80), email: s(b.email, 120), phone: s(b.phone, 20), order_number: s(b.orderNumber, 30), body: s(b.body, 3000) };
  if (row.name.length < 2 || !isEmail(row.email) || row.body.length < 10) throw new CheckoutError('Add your name, a valid email and a message of at least 10 characters.');
  const saved = must(await db().from('messages').insert(row).select('id').single());
  const reference = 'MSG-' + String(saved.id).slice(0, 8).toUpperCase();
  await emailMessageCopy({ ...row, reference });
  const safe = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, `New ${row.kind} message`, `<p>${safe(row.name)} &lt;${safe(row.email)}&gt;</p><p>${safe(row.body)}</p>`);
  return json({ ok: true, reference });
});
