'use client';
import { useEffect, useState } from 'react';
import { api, useData, Status, Title, Input, Check } from './ui';
import Team from './Team';

const STORE = [['business_name', 'Brand name'], ['legal_name', 'Legal company name'], ['address', 'Registered address'], ['contact_email', 'Customer care email'], ['contact_phone', 'Customer care phone'], ['gst_number', 'GSTIN'], ['return_days', 'Return window (days)'], ['exchange_days', 'Exchange window (days)'], ['refund_days', 'Refunds start within (business days)'], ['return_shipping', 'Return shipping: who pays and how much (a full sentence, no full stop)'], ['dispatch_days', 'Dispatch time (business days)'], ['delivery_days', 'Delivery time after dispatch (business days)'], ['jurisdiction', 'Court jurisdiction (city, state)'], ['grievance_name', 'Grievance Officer name'], ['grievance_email', 'Grievance Officer email'], ['grievance_phone', 'Grievance Officer phone'], ['policy_date', 'Policies effective from']];

function Form({ section, initial, children, title }) {
  const [v, setV] = useState(initial);
  const [message, setMessage] = useState('');
  useEffect(() => setV(initial), [initial]);
  const save = async (e) => { e.preventDefault(); setMessage('Saving…'); const { meta_pixel_id: _pixel, ...rest } = v; // the Pixel has its own card
    const r = await api('/api/admin/settings', { key: section, value: section === 'store' ? rest : v }, 'PUT'); setMessage(r.ok ? 'Saved.' : r.data.error); if (r.ok) setV(r.data.value); };
  return (
    <form className="s-form a-card" onSubmit={save}>
      <h2>{title}</h2>
      {children(v, (k, x) => setV({ ...v, [k]: x }))}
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
                <Check label="Cash on delivery is on" checked={v.cod_enabled} onChange={(x) => set('cod_enabled', x)} />
                {number(v, set, 'cod_fee', 'COD charge (₹)')}
                {number(v, set, 'cod_upfront_percent', 'COD upfront %', '0 = pay everything on delivery. Above 0, that share is paid online first and no WhatsApp code is asked.', 100)}
                <Check label="Confirm 0% COD orders with a WhatsApp code" checked={v.cod_otp_required} onChange={(x) => set('cod_otp_required', x)} />
              </>
            )}
          </Form>
          <PixelCard initial={data.store.meta_pixel_id} />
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
