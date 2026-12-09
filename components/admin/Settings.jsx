'use client';
import { useEffect, useState } from 'react';
import { api, useData, Status, Title, Input, Check } from './ui';
import Team from './Team';

const STORE = [['business_name', 'Brand name'], ['legal_name', 'Legal company name'], ['address', 'Registered address'], ['contact_email', 'Customer care email'], ['contact_phone', 'Customer care phone'], ['gst_number', 'GSTIN'], ['return_days', 'Return window (days)'], ['exchange_days', 'Exchange window (days)'], ['refund_days', 'Refunds start within (business days)'], ['return_shipping', 'Return shipping: who pays and how much (a full sentence, no full stop)'], ['dispatch_days', 'Dispatch time (business days)'], ['delivery_days', 'Delivery time after dispatch (business days)'], ['jurisdiction', 'Court jurisdiction (city, state)'], ['grievance_name', 'Grievance Officer name'], ['grievance_email', 'Grievance Officer email'], ['grievance_phone', 'Grievance Officer phone'], ['policy_date', 'Policies effective from']];

function Form({ section, initial, children, title }) {
  const [v, setV] = useState(initial);
  const [message, setMessage] = useState('');
  useEffect(() => setV(initial), [initial]);
  const save = async (e) => { e.preventDefault(); setMessage('Saving…'); const { meta_pixel_id: _pixel, clarity_project_id: _cid, clarity_recordings_url: _curl, ...rest } = v; // the Pixel and Clarity have their own cards
    const r = await api('/api/admin/settings', { key: section, value: section === 'store' ? rest : section === 'commerce' ? Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('risk_'))) : v }, 'PUT'); setMessage(r.ok ? 'Saved.' : r.data.error); if (r.ok) setV(r.data.value); };
  return (
    <form className="s-form a-card" onSubmit={save}>
      <h2>{title}</h2>
      {children(v, (k, x) => setV({ ...v, [k]: x }))}
      <button type="submit" className="s-btn">Save</button> <span role="status">{message}</span>
    </form>
  );
}


// Every risk rule, in one place. "Mark Risky" tells your team to call and check the order. "Ask token" also makes a cash on delivery customer pay the token online first.
// Ticking Ask token always ticks Mark Risky. A rule with neither ticked is off.
const RULE_UI = [
  { code: 'duplicate_order', title: 'Duplicate order', help: 'The same items (same product and size, any quantity) as an earlier order of the same phone or email that is not delivered yet, placed within the days below.', numbers: [['risk_duplicate_days', 'Look back (days)']] },
  { code: 'high_value', title: 'High order value', help: 'The order value after discounts (before shipping and the COD charge) is above this amount. 0 turns the amount check off.', numbers: [['risk_high_value_amount', 'Amount (₹)']] },
  { code: 'last_order', title: 'Last order not delivered', help: 'The latest earlier order of the same phone or email is Confirmed, Processing, Shipped, Out for delivery, RTO or Refused (not Delivered).', checks: [['risk_clear_delivered', 'A delivered earlier order of this customer clears this rule and the same-IP rule']] },
  { code: 'ip_reuse', title: 'Same IP, new identity', help: 'An earlier order (not cancelled) from the same IP address under a different phone or email, within the days below.', numbers: [['risk_ip_days', 'Window (days)']] },
  { code: 'fast', title: 'Reached checkout too fast', help: 'Checkout opened less than this many seconds after the visit started.', numbers: [['risk_checkout_seconds', 'Seconds']], checks: [['risk_ignore_direct_checkout', 'Do not time a visit that began on the checkout page itself (for example a WhatsApp reminder link)']] },
  { code: 'gps_far', title: 'GPS far from the PIN', help: 'Only when the customer used "Use current location" and then changed the PIN: more than this far from the GPS point.', numbers: [['risk_gps_km', 'Distance (km)']], checks: [['risk_gps_add_reach', 'Add the PIN\'s own spread to the distance (large rural PINs)']] },
  { code: 'typed_address', title: 'Address typed, not from Google', help: 'The area was typed instead of chosen from Google suggestions, or the PIN was changed after a Google pick. Skipped when Google address search is not working.' },
  { code: 'house_incomplete', title: 'House number incomplete', help: 'The house / flat number has no digit in it (only words).' },
  { code: 'landmark_odd', title: 'Landmark does not look like a name', help: 'The landmark looks like junk (for example "na", "ok", keyboard letters).' },
  { code: 'area_odd', title: 'Area does not look like a name', help: 'The area looks like junk (for example "xxxx", keyboard letters).' },
  { code: 'units', title: 'Several units, not a bundle', help: 'This many units or more outside an element combo. Element combos and combo codes marked "safe bundle" are not counted.', numbers: [['risk_units', 'Units (2 or more)']] },
  { code: 'cod_unknown', title: 'No cash on delivery answer for the PIN', help: 'Nobody (admin lists, Shadowfax) could say whether COD works for this PIN. COD stays available.' },
];
/** Only the risk values are sent, so they cannot overwrite the other commerce settings. */
function RiskCard({ initial }) {
  const [v, setV] = useState(initial);
  const [message, setMessage] = useState('');
  useEffect(() => setV(initial), [initial]);
  const save = async (e) => {
    e.preventDefault(); setMessage('Saving…');
    const body = Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('risk_')));
    const r = await api('/api/admin/settings', { key: 'commerce', value: body }, 'PUT');
    setMessage(r.ok ? 'Saved.' : r.data.error);
    if (r.ok) setV(Object.fromEntries(Object.entries(r.data.value).filter(([k]) => k.startsWith('risk_'))));
  };
  const set = (k, x) => setV({ ...v, [k]: x });
  const flag = (c, x) => setV({ ...v, ['risk_flag_' + c]: x, ...(x ? {} : { ['risk_token_' + c]: false }) });
  const token = (c, x) => setV({ ...v, ['risk_token_' + c]: x, ...(x ? { ['risk_flag_' + c]: true } : {}) });
  return (
    <form className="s-form a-card" onSubmit={save} data-risk-settings>
      <h2>Order risk rules</h2>
      <p className="s-sub">Every order is checked against the rules below. For each rule you choose what happens when it matches: <b>Mark Risky</b> (your team sees "Risky: call and check" on the order) and <b>Ask token</b> (a customer paying by cash on delivery must first pay the token below online, and pays the rest on delivery). A rule with neither ticked is off. Customers never see the word risky or the reasons.</p>
      <label className="s-field a-field"><span>Order risk checks</span>
        <select value={v.risk_mode} onChange={(e) => set('risk_mode', e.target.value)}>
          <option value="on">On: use the rules below, including Ask token</option>
          <option value="shadow">Record only: mark orders Risky, but nobody is asked for a token</option>
          <option value="off">Off: no checks</option>
        </select></label>
      <Input label="Token amount for cash on delivery (₹)" help="Paid online now when a cash on delivery order matches a rule ticked Ask token. It is taken off the total, and the rest is paid on delivery." type="number" min="0" inputMode="numeric" value={v.risk_token_amount ?? ''} onChange={(e) => set('risk_token_amount', e.target.value)} />
      {RULE_UI.map((r) => (
        <fieldset key={r.code} className="a-rule" data-rule={r.code}>
          <legend>{r.title}</legend>
          <p className="s-sub">{r.help}</p>
          {(r.numbers || []).map(([k, label]) => <Input key={k} label={label} type="number" min="0" inputMode="numeric" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />)}
          {(r.checks || []).map(([k, label]) => <Check key={k} label={label} checked={Boolean(v[k])} onChange={(x) => set(k, x)} />)}
          <div className="a-rule-pick">
            <Check label="Mark Risky (call and check)" checked={Boolean(v['risk_flag_' + r.code])} onChange={(x) => flag(r.code, x)} />
            <Check label="Ask token (cash on delivery)" checked={Boolean(v['risk_token_' + r.code])} onChange={(x) => token(r.code, x)} />
          </div>
        </fieldset>
      ))}
      <p className="s-sub">Also: a phone number you mark <b>Trusted</b> on an order page is never flagged, and one marked <b>Always flag as Risky</b> always is and always asks for the token.</p>
      <Input label="Remember a PIN's COD answer (hours)" help="The courier is asked once per PIN in this time. If it cannot be reached, the last answer is used." type="number" min="0" inputMode="numeric" value={v.risk_cod_cache_hours ?? ''} onChange={(e) => set('risk_cod_cache_hours', e.target.value)} />
      <p className="s-sub">Cash on delivery by PIN uses the lists "COD off PINs" and "COD allowed PINs" in Delivery settings, and the Shadowfax serviceability check when SHADOWFAX_API_TOKEN is set in Vercel (see SETTINGS_GUIDE.md). Shadowfax does not report COD itself, so "cannot deliver to this PIN" means no COD there.</p>
      <button type="submit" className="s-btn">Save</button> <span role="status">{message}</span>
    </form>
  );
}

/** Only this one value is sent, so it cannot overwrite business details saved elsewhere. */
function PixelCard({ initial }) {
  const [id, setId] = useState(initial || '');
  const [saved, setSaved] = useState(initial || '');
  const [message, setMessage] = useState('');
  const save = async (e) => {
    e.preventDefault(); setMessage('Saving…');
    const r = await api('/api/admin/settings', { key: 'store', value: { meta_pixel_id: id } }, 'PUT');
    if (!r.ok) { setMessage(r.data.error); return; }
    setId(r.data.value.meta_pixel_id || ''); setSaved(r.data.value.meta_pixel_id || '');
    setMessage(r.data.value.meta_pixel_id ? 'Saved. The shop starts using it within about a minute.' : 'Saved. The Pixel is off.');
  };
  return (
    <form className="s-form a-card" onSubmit={save}>
      <h2>Meta Pixel (Facebook and Instagram ads)</h2>
      <Input label="Pixel ID" help="Meta Events Manager > your Pixel > Settings. Only the number, for example 123456789012345. Leave empty to turn the Pixel off." inputMode="numeric" autoComplete="off" maxLength={20} value={id} onChange={(e) => setId(e.target.value.replace(/\s/g, ''))} />
      <p className="s-sub">Reports to Meta: PageView, ViewContent, AddToCart, AddToWishlist, InitiateCheckout, AddPaymentInfo, Contact and Purchase. Product ids are the product web names (for example <b>orbit</b>), so use the same in a Meta catalogue. Purchase is sent once per confirmed order, including cash on delivery orders, with the order total in INR. No names, emails or phone numbers are sent.</p>
      <button type="submit" className="s-btn" disabled={id === saved}>Save</button> <span role="status">{message}</span>
    </form>
  );
}

/** Only these two values are sent, so they cannot overwrite business details saved elsewhere. */
function ClarityCard({ initial }) {
  const [id, setId] = useState(initial?.clarity_project_id || '');
  const [url, setUrl] = useState(initial?.clarity_recordings_url || '');
  const [saved, setSaved] = useState(JSON.stringify([initial?.clarity_project_id || '', initial?.clarity_recordings_url || '']));
  const [message, setMessage] = useState('');
  const save = async (e) => {
    e.preventDefault(); setMessage('Saving…');
    const r = await api('/api/admin/settings', { key: 'store', value: { clarity_project_id: id, clarity_recordings_url: url } }, 'PUT');
    if (!r.ok) { setMessage(r.data.error); return; }
    setId(r.data.value.clarity_project_id || ''); setUrl(r.data.value.clarity_recordings_url || '');
    setSaved(JSON.stringify([r.data.value.clarity_project_id || '', r.data.value.clarity_recordings_url || '']));
    setMessage(r.data.value.clarity_project_id ? 'Saved. The shop starts using it within about a minute.' : 'Saved. Clarity is off.');
  };
  return (
    <form className="s-form a-card" onSubmit={save}>
      <h2>Microsoft Clarity (session recordings)</h2>
      <Input label="Project ID" help="Clarity > your project > Settings > Overview. About 10 letters and numbers, for example abcd1234ef. Leave empty to turn Clarity off." autoComplete="off" maxLength={20} value={id} onChange={(e) => setId(e.target.value)} />
      <Input label="Recordings page link (optional)" help="In Clarity open Recordings and copy the address from your browser. The Watch recording buttons will open it. Empty = Clarity's home page." autoComplete="off" maxLength={300} value={url} onChange={(e) => setUrl(e.target.value)} />
      <p className="s-sub">Recordings stay with Microsoft for about 30 days. Our database only keeps one small row per visitor (Admin &gt; Visitors). Not recorded: staff pages. Clarity hides typed text in form boxes in every masking mode, so names and addresses typed in boxes will not be visible in recordings.</p>
      <button type="submit" className="s-btn" disabled={JSON.stringify([id, url]) === saved}>Save</button> <span role="status">{message}</span>
    </form>
  );
}

export default function Settings() {
  const { data, error, loading } = useData('/api/admin/settings');
  const me = useData('/api/admin/me');
  const number = (v, set, k, label, help, max) => <Input label={label} help={help} type="number" min="0" max={max} inputMode="numeric" value={v[k]} onChange={(e) => set(k, e.target.value)} />;
  return (
    <>
      <Title>Settings</Title>
      <Status loading={loading} error={error} />
      {data && (
        <div className="a-cols">
          <Form section="commerce" title="Payments and delivery" initial={data.commerce}>
            {(v, set) => (
              <>
                <Input label="Order number prefix (letters)" value={v.order_prefix} maxLength={6} onChange={(e) => set('order_prefix', e.target.value)} />
                {number(v, set, 'shipping_fee', 'Shipping fee (₹)', 'Charged on online and COD orders below the free-shipping amount.')}
                {number(v, set, 'free_shipping_min', 'Free shipping from (₹)', 'Order value after discount.')}
                <Check label="Free shipping on cash on delivery orders" checked={v.cod_free_shipping} onChange={(x) => set('cod_free_shipping', x)} />
                <Input label="Discount for paying online (prepaid)" as="select" value={v.prepaid_discount_type} onChange={(e) => set('prepaid_discount_type', e.target.value)}>
                  <option value="none">No prepaid discount</option><option value="flat">Rupees off (₹)</option><option value="percent">Percent off (%)</option>
                </Input>
                {v.prepaid_discount_type !== 'none' && (
                  <>
                    {number(v, set, 'prepaid_discount_value', v.prepaid_discount_type === 'percent' ? 'Prepaid discount (%)' : 'Prepaid discount (₹)', 'Applies only when the customer pays everything online. Not to cash on delivery, including part-paid COD.', v.prepaid_discount_type === 'percent' ? 90 : undefined)}
                    {number(v, set, 'prepaid_discount_min', 'Minimum order value (₹)', 'Value after any code. 0 = every online order gets it.')}
                    {v.prepaid_discount_type === 'percent' && number(v, set, 'prepaid_discount_cap', 'Largest discount (₹)', '0 = no limit.')}
                  </>
                )}
                <Check label="Cash on delivery is on" checked={v.cod_enabled} onChange={(x) => set('cod_enabled', x)} />
                {number(v, set, 'cod_fee', 'COD charge (₹)')}
                {number(v, set, 'cod_upfront_percent', 'COD upfront %', '0 = pay everything on delivery. Above 0, that share is paid online first and no WhatsApp code is asked.', 100)}
                <Check label="Confirm 0% COD orders with a WhatsApp code" checked={v.cod_otp_required} onChange={(x) => set('cod_otp_required', x)} />
                <Check label="Require prepaid when address is flagged" checked={v.prepaid_if_flagged} onChange={(x) => set('prepaid_if_flagged', x)} />
                <h3>WhatsApp messages</h3>
                <p className="s-sub">Each needs its template approved in WhatsApp Manager first (see WHATSAPP_NOTIFICATIONS.md). Messages that fail never stop an order.</p>
                <Check label="Send the order confirmation on WhatsApp when an order is placed" checked={v.wa_order_placed} onChange={(x) => set('wa_order_placed', x)} />
                <Check label="Send tracking on WhatsApp when you mark an order shipped" checked={v.wa_shipped} onChange={(x) => set('wa_shipped', x)} />
                <Check label="Send a delivered message (needs the delivered template; not used yet)" checked={v.wa_delivered} onChange={(x) => set('wa_delivered', x)} />
                <Check label="Cart reminder on WhatsApp for people who ticked the box and did not finish" checked={v.wa_recovery} onChange={(x) => set('wa_recovery', x)} />
                {v.wa_recovery && (
                  <>
                    {number(v, set, 'recovery_delay_min', 'Send the reminder after (minutes)', 'Minutes of no activity before the reminder. 10 to 1440. Sent only between 9 am and 9 pm India time.')}
                    {number(v, set, 'recovery_discount_percent', 'Discount in the reminder (%)', 'A one-use code is made for each person. The message says this percentage, so it must be 1 or more.', 90)}
                    {number(v, set, 'recovery_valid_hours', 'The code lasts (hours)', '1 to 168.')}
                  </>
                )}
                <Input label="Not serviceable PIN codes" as="textarea" rows={3} help="Orders to these PINs are stopped at checkout. Separate with commas or new lines. 79* means every PIN starting 79." value={v.blocked_pins ?? ''} onChange={(e) => set('blocked_pins', e.target.value)} />
                <Input label="Cash on delivery ONLY for these PIN codes" as="textarea" rows={4} help="Leave empty to allow COD everywhere. When filled, COD is offered only for these PINs (product page and checkout); every other PIN pays online. Comma or new-line separated, 79* means a whole region. Up to 25,000 entries." value={v.cod_on_pins ?? ''} onChange={(e) => set('cod_on_pins', e.target.value)} />
                <Input label="Cash on delivery off for these PIN codes" as="textarea" rows={3} help="These PINs can only pay online. Same format." value={v.cod_off_pins ?? ''} onChange={(e) => set('cod_off_pins', e.target.value)} />
              </>
            )}
          </Form>
          <RiskCard initial={Object.fromEntries(Object.entries(data.commerce).filter(([k]) => k.startsWith('risk_')))} />
          <PixelCard initial={data.store.meta_pixel_id} />
          <ClarityCard initial={data.store} />
          <Form section="store" title="Business details" initial={data.store}>
            {(v, set) => (
              <>
                <p className="s-sub">These fill the footer and every legal page. Replace everything in [BRACKETS] before launch.</p>
                {STORE.map(([k, label]) => <Input key={k} label={label} value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />)}
              </>
            )}
          </Form>
        </div>
      )}
      {me.data?.admin?.isOwner ? <Team /> : me.data && <p className="s-sub">Only the owner can manage the team.</p>}
    </>
  );
}
