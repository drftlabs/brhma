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
  ['risk_threshold', 'Risky at this score', 'Total points at which an order is Risky. Rules a to e score 100 each, so they make an order Risky on their own.'],
  ['risk_repeat_days', 'Repeat order window (days)', 'Rules a and j look back this many days.'],
  ['risk_far_km', 'Far address (km)', 'Rule d: pinned location this far or more from the PIN code.'],
  ['risk_fast_seconds', 'Fast fill (seconds)', 'Rule e: checkout opened to order placed in less time than this.'],
  ['risk_night_start', 'Late night from (hour, India time)', 'Rule f. 0 = midnight.'], ['risk_night_end', 'Late night until (hour, not included)', '5 = up to 04:59.'],
  ['risk_ip_orders', 'Orders from one network', 'Rule i: this many orders (the new one counts) ...'], ['risk_ip_hours', '... within (hours)', ''],
  ['risk_pts_repeat', 'Points: a. repeat order', ''], ['risk_pts_failure', 'Points: b. earlier RTO or refusal', ''], ['risk_pts_landmark', 'Points: c. weak landmark', ''],
  ['risk_pts_far', 'Points: d. far address', ''], ['risk_pts_fast', 'Points: e. fast fill', ''], ['risk_pts_night', 'Points: f. late night', ''],
  ['risk_pts_sizes', 'Points: g. several sizes of one item', ''], ['risk_pts_junk', 'Points: h. junk name or email', ''], ['risk_pts_ip', 'Points: i. many orders, one network', ''],
  ['risk_pts_sameaddr', 'Points: j. same address, other phone', ''], ['risk_pts_soft', 'Points: k. each address notice', ''],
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
      <p className="s-sub">Each checkout is Normal or Risky. A Risky customer can pay online or choose cash on delivery with a small advance. Customers never see the word risky, the score or the reasons.</p>
      <label className="s-field a-field"><span>Mode</span>
        <select value={v.risk_mode} onChange={(e) => set('risk_mode', e.target.value)}>
          <option value="on">On: ask Risky customers for the advance</option>
          <option value="shadow">Shadow: score and record only, nothing changes for customers</option>
          <option value="off">Off: no checks</option>
        </select></label>
      <Check label="Trusted customers skip risk rules (a, c to k) after a delivered order and no RTO or refusal" checked={v.risk_trust_skip} onChange={(x) => set('risk_trust_skip', x)} />
      {RISK_NUMBERS.map(([k, label, help]) => <Input key={k} label={label} help={help} type="number" min="0" inputMode="numeric" value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} />)}
      <Input label="Generic landmark words" as="textarea" rows={2} help="Rule c: a landmark made only of these words is weak. Separate with commas." value={v.risk_generic_words ?? ''} onChange={(e) => set('risk_generic_words', e.target.value)} />
      <Input label="Throwaway email domains" as="textarea" rows={3} help="Rule h. Separate with commas." value={v.risk_disposable_domains ?? ''} onChange={(e) => set('risk_disposable_domains', e.target.value)} />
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
