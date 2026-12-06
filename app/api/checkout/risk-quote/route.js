// Tells the checkout whether cash on delivery needs an advance on this order. The browser only displays the answer:
// the order route works it out again and enforces it. The answer never says why.
import { route, json, readJson, clientIp, limit } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { validateCustomer } from '@/lib/validate';
import { computeTotals } from '@/lib/pricing';
import { loadLines, findDiscount } from '@/lib/checkout';
import { checkAddress } from '@/lib/address-check';
import { evaluateRisk, saveCheckoutRisk, riskPatch } from '@/lib/risk-load';

export const dynamic = 'force-dynamic';

export const POST = route(async (req) => {
  const ip = clientIp(req);
  await limit('riskq:' + ip, 60, 600);
  const b = await readJson(req);
  const none = { ready: false, advance: 0 };
  const { data: c, ok } = validateCustomer(b.customer);
  if (!ok) return json(none);
  const { commerce } = await getSettings();
  if (!commerce.cod_enabled) return json(none);
  const lines = await loadLines(b.cart);
  let discount = null;
  try { discount = await findDiscount(b.discountCode); computeTotals({ lines, discount, settings: commerce }); } catch { discount = null; }
  const g = b.customer || {};
  const check = checkAddress(
    { ...c, method: 'cod', phoneVerified: Boolean(commerce.cod_otp_required), geo: { lat: g.lat, lon: g.lon, source: g.addressSource, googlePin: g.googlePin } },
    { blockedPins: commerce.blocked_pins, codOffPins: commerce.cod_off_pins, codOnPins: commerce.cod_on_pins },
  );
  if (check.result === 'block') return json(none);
  const sessionId = /^[\w-]{8,64}$/.test(String(b.sessionId || '')) ? String(b.sessionId) : '';
  const r = await evaluateRisk({ commerce, customer: c, lines, geo: check.geo, pin: check.entry, softFlags: check.reasons.filter((x) => x.soft).length, ip, sessionId, final: false });
  const cod = computeTotals({ lines, discount, method: 'cod', settings: commerce, tokenAmount: r.token });
  if (sessionId) {
    await saveCheckoutRisk(sessionId, riskPatch(r, {
      name: c.name, phone: c.phone, email: c.email, address_known: true, total: cod.total, visitor_id: String(b.visitorId || '').slice(0, 64) || undefined,
      // "Shown" means the customer picked cash on delivery and the advance was on the screen.
      ...(b.method === 'cod' && r.token > 0 ? { token_shown: true, token_amount: r.token } : {}),
    })).catch(() => {});
  }
  return json({ ready: true, advance: r.token, cod: r.token > 0 ? cod : null });
});
