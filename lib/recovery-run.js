// Runs from the timer (Vercel cron) every few minutes. Safe to run twice: each checkout is stamped before its message is sent.
import { db, must } from './supabase-admin';
import { getSettings } from './settings';
import { buildMessage, sendOnce, configured } from './notify';
import { reminderDue, inSendingHours, newRecoveryCode } from './recovery';

export async function runRecovery(now = new Date()) {
  const { commerce } = await getSettings();
  if (!commerce.wa_recovery) return { status: 'off' };
  if (!configured()) return { status: 'WhatsApp is not set up' };
  if (!inSendingHours(now)) return { status: 'outside 9am to 9pm India time' };
  const delay = Math.max(10, Number(commerce.recovery_delay_min) || 60);
  const hours = Math.max(1, Number(commerce.recovery_valid_hours) || 24);
  const percent = Math.min(90, Math.max(1, Number(commerce.recovery_discount_percent) || 5));
  const rows = must(await db().from('checkouts').select('*').is('recovered_order_id', null).is('wa_reminder_sent_at', null).eq('whatsapp_optin', true)
    .gte('updated_at', new Date(now - 48 * 3600e3).toISOString()).lte('updated_at', new Date(now - delay * 60e3).toISOString()).order('updated_at').limit(25));
  if (!rows.length) return { status: 'ok', sent: 0, checked: 0 };
  const phones = [...new Set(rows.map((r) => r.phone).filter(Boolean))];
  const out = new Set(must(await db().from('wa_optouts').select('phone').in('phone', phones)).map((r) => r.phone));
  const bought = new Set(must(await db().from('orders').select('phone').in('phone', phones).gte('created_at', new Date(now - 48 * 3600e3).toISOString()).neq('status', 'cancelled')).map((r) => r.phone));
  let sent = 0; let failed = 0;
  for (const c of rows) {
    // Anyone who already bought, or asked us to stop, is marked as done without a message.
    if (bought.has(c.phone) || out.has(c.phone)) { await db().from('checkouts').update({ wa_reminder_sent_at: now.toISOString() }).eq('session_id', c.session_id).is('wa_reminder_sent_at', null); continue; }
    if (!reminderDue(c, { now, delayMin: delay })) continue;
    const claimed = must(await db().from('checkouts').update({ wa_reminder_sent_at: now.toISOString() }).eq('session_id', c.session_id).is('wa_reminder_sent_at', null).select('session_id'));
    if (!claimed.length) continue; // another run took it
    let code = '';
    for (let tries = 0; tries < 3 && !code; tries += 1) {
      const candidate = newRecoveryCode();
      const { error } = await db().from('discounts').insert({ code: candidate, type: 'percent', value: percent, min_order: 0, max_uses: 1, expires_at: new Date(now.getTime() + hours * 3600e3).toISOString() });
      if (!error) code = candidate;
    }
    if (!code) { failed += 1; continue; }
    await db().from('checkouts').update({ recovery_code: code }).eq('session_id', c.session_id);
    const result = await sendOnce('cart_recovery', c.session_id, c.phone, buildMessage('cart_recovery', { checkout: c, percent, hours }));
    if (result === 'sent') sent += 1; else failed += 1;
  }
  return { status: 'ok', checked: rows.length, sent, failed };
}
