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


const RISK_NUMBERS = [
  ['risk_token_amount', 'Advance token (₹)', 'Paid online now by a Risky customer who chooses cash on delivery. It is taken off the total.'],
  ['risk_ip_days', 'Rule 2: IP reuse window (days)', 'An earlier order (not cancelled) from the same IP address, under a different phone or email, within this many days makes the checkout Risky.'],
  ['risk_checkout_seconds', 'Rule 3: fast to checkout (seconds)', 'Risky if checkout opens less than this many seconds after the visit started.'],
  ['risk_gps_km', 'Rule 4: GPS far from the PIN (km)', 'Only for customers who tapped "Use current location". Risky if that point is more than this far from the PIN now in the form. Typed and Google addresses are not checked by this rule.'],
  ['risk_units', 'Rule 9: units that are not a bundle', 'Risky from this many units (2 = the same product twice, or two different products). Element combos and safe combo codes are not counted.'],
  ['risk_cod_cache_hours', 'Remember a PIN\'s COD answer (hours)', 'The courier is asked once per PIN in this time. If it cannot be reached, the last answer is used.'],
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
  return (
    <form className="s-form a-card" onSubmit={save} data-risk-settings>
      <h2>Order risk</h2>
      <p className="s-sub">Each order is marked Normal or Risky for your team to call and check. It is Risky if any one rule fires: (1) the customer's last order is not Delivered, (2) the same IP was used by a different phone or email, (3) checkout opened too soon after landing, (4) the GPS point is far from the PIN (only when the customer used Use current location), (5) the area or PIN was typed instead of chosen from Google suggestions, (6) the house number has no digits, (7) the landmark does not look like a real name, (8) the area does not look like a real name, (9) several units that are not a bundle. <b>In "Flag only" mode (the current setting) the customer sees nothing different and is never asked for an advance.</b> Customers never see the word risky or the reasons.</p>
      <label className="s-field a-field"><span>Mode</span>
        <select value={v.risk_mode} onChange={(e) => set('risk_mode', e.target.value)}>
          <option value="on">On: also ask Risky customers for the advance token (paused)</option>
          <option value="shadow">Flag only (current): mark orders Risky for the team, nothing changes for customers</option>
          <option value="off">Off: no checks</option>
        </select></label>
      <Check label="Rules 1 and 2: a delivered earlier order for the same phone or email clears them" checked={v.risk_clear_delivered} onChange={(x) => set('risk_clear_delivered', x)} />
      <Check label="Rule 3: do not time a visit that began on the checkout page itself (for example a WhatsApp reminder link)" checked={v.risk_ignore_direct_checkout} onChange={(x) => set('risk_ignore_direct_checkout', x)} />
      <Check label="Rules 6 to 8: flag a house number without digits, and a landmark or area that does not look like a real name" checked={v.risk_address_quality} onChange={(x) => set('risk_address_quality', x)} />
      <Check label="Rule 5: typed address (not from Google suggestions) makes the checkout Risky" checked={v.risk_typed_address} onChange={(x) => set('risk_typed_address', x)} />
      <Check label="Rule 4: add the PIN's own spread to the distance (large rural PINs)" checked={v.risk_gps_add_reach} onChange={(x) => set('risk_gps_add_reach', x)} />
      <Check label="No cash on delivery answer at all for a PIN: keep COD available, but treat the checkout as Risky" checked={v.risk_cod_unknown_risky} onChange={(x) => set('risk_cod_unknown_risky', x)} />
      {RISK_NUMBERS.map(([k, label, help]) => <Input key={k} label={label} help={help} type="number" min="0" inputMode="numeric" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />)}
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
