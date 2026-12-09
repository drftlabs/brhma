'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, useData, Status, Title, Badge, Input, Dialog } from './ui';
import { VisitorTimeline } from './RecordingLinks';
import { rupees, when } from '@/lib/format';

export default function OrderDetail({ id }) {
  const { data, error, loading, reload } = useData('/api/admin/orders/' + id);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [ship, setShip] = useState(null);
  const [cancel, setCancel] = useState(null);
  const [remove, setRemove] = useState(null);
  const [notes, setNotes] = useState(null);
  const [outcome, setOutcome] = useState(null);
  if (!data) return <Status loading={loading} error={error} />;
  const o = data.order;
  const closed = ['cancelled', 'refunded', 'rto', 'refused'].includes(o.status);
  const pending = o.status === 'pending_payment';

  const act = async (body, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true); setMessage('');
    const r = await api('/api/admin/orders/' + id, body, 'PATCH');
    setBusy(false);
    if (!r.ok) { setMessage(r.data.error); return; }
    setShip(null); setCancel(null); setNotes(null); setOutcome(null);
    const wa = r.data.whatsapp === 'sent' ? ' WhatsApp message sent.' : r.data.whatsapp === 'failed' ? ' The WhatsApp message could not be sent: see WhatsApp messages below.' : '';
    setMessage(r.data.whatsappSent ? 'WhatsApp message sent to the customer.' : wa && r.data.emailed !== true ? 'Saved.' + wa : r.data.emailed === true && wa ? 'Saved. Email sent.' + wa : r.data.emailed === true ? 'Saved. Email sent to the customer.' : r.data.emailed === false && ['ship', 'deliver', 'cancel'].includes(body.action) && !pending ? 'Saved, but no email was sent. Check the Resend settings.' : 'Saved.');
    reload();
  };
  const del = async () => {
    const r = await api(`/api/admin/orders/${id}?confirm=${encodeURIComponent(remove)}`, undefined, 'DELETE');
    if (r.ok) window.location.assign('/admin/orders'); else setMessage(r.data.error);
    if (!r.ok) setRemove(null);
  };
  const B = ({ children, ...p }) => <button type="button" className="s-btn s-ghost" disabled={busy} {...p}>{children}</button>;

  return (
    <>
      <Title actions={<Link href="/admin/orders" prefetch={false}>All orders</Link>}>{o.order_number}</Title>
      <p><Badge value={o.status} /> <span className="a-badge a-mute">stage: {o.stage.replace(/_/g, ' ')}</span> <b>{o.payment}</b>{o.phone_verified && <span className="a-badge a-good">phone verified on WhatsApp</span>}</p>
      {o.repeat_order && (
        <div className="a-alert" role="note">
          <b>Repeat order: this is the customer's order number {o.customer_order_no}.</b> Call centre to check it before shipping.
          {data.customerId && <> <Link href={'/admin/customers/' + data.customerId} prefetch={false}>See the customer profile and their other orders</Link></>}
        </div>
      )}
      {o.risk_verdict && (
        <div className={'a-alert' + (o.risk_verdict === 'risky' ? '' : ' a-alert-ok')} role="note" data-risk>
          <b>Risk: {o.risk_verdict === 'risky' ? 'Risky: call the customer and check this order before shipping' : 'Normal'}</b> {o.risk_version !== 2 ? <small> (worked out with the earlier points rules{o.risk_score != null ? `, score ${o.risk_score}` : ''})</small> : null}{o.risk_mode === 'shadow' ? <small> (Record only mode: the customer was not asked for a token)</small> : null}
          {(o.risk_reasons || []).length > 0 && <ul>{o.risk_reasons.map((r, i) => <li key={i}>{r.text}{r.token ? <small> (this rule asks for the token)</small> : null}{r.points ? <small> ({r.points} points, earlier rules)</small> : null}</li>)}</ul>}
          {o.token_required
            ? <p><b>{o.status !== 'pending_payment' && o.amount_paid >= o.token_amount ? `Token paid, order confirmed.` : 'Advance token required, not paid yet.'}</b> Advance {rupees(o.token_amount)}. Balance due on delivery: {rupees(o.due)}.{o.token_refund_due && <> <span className="a-badge a-bad">Token refund due</span> Cancelled before shipping: send the advance back (Razorpay dashboard), then use Mark refunded.</>}</p>
            : <p>Advance token: not needed{o.risk_verdict === 'risky' ? ' (no rule that matched asks for one, or the order was prepaid)' : ''}.</p>}
          {o.cod_pin_available === false && <p data-cod-off><b>Cash on delivery was not available for PIN {o.pincode}</b> ({o.cod_pin_source === 'admin_list' ? 'the admin PIN list' : o.cod_pin_source === 'none' ? 'no answer' : 'Shadowfax'} said so).</p>}
          {o.cod_pin_available === true && o.cod_pin_source === 'none' && o.payment_method === 'cod' && <p><small>Cash on delivery for this PIN could not be checked (no answer), so the checkout was treated as Risky.</small></p>}
        </div>
      )}
      {o.phone && (
        <p className="s-sub">Phone mark: <b>{data.riskFlag === 'trusted' ? 'Trusted' : data.riskFlag === 'always_token' ? 'Always flagged Risky' : 'none'}</b>{' '}
          {data.riskFlag !== 'trusted' && <button type="button" className="s-link" disabled={busy} onClick={() => act({ action: 'risk_flag', flag: 'trusted' })}>Mark as Trusted</button>}{' '}
          {data.riskFlag !== 'always_token' && <button type="button" className="s-link" disabled={busy} onClick={() => act({ action: 'risk_flag', flag: 'always_token' })}>Always flag as Risky</button>}{' '}
          {data.riskFlag && <button type="button" className="s-link" disabled={busy} onClick={() => act({ action: 'risk_flag', flag: null })}>Clear mark</button>}</p>
      )}
      {o.status === 'rto' || o.status === 'refused' ? <p className="a-alert" role="note"><b>{o.status === 'rto' ? 'Returned to us (RTO)' : 'Refused at delivery'}</b> {when(o.rto_at)}: {o.rto_reason}</p> : null}
      {!o.repeat_order && data.customerId && <p className="s-sub"><Link href={'/admin/customers/' + data.customerId} prefetch={false}>Customer profile</Link></p>}
      {o.notes && /SHORTFALL|limit/i.test(o.notes) && <p className="a-alert">{o.notes}</p>}
      {o.address_check_result === 'flag' && (
        <div className="a-alert" role="note">
          <b>Check this address{o.payment_method === 'cod' ? ' before shipping cash on delivery' : ''}.</b>
          <ul>{(o.address_check_reasons || []).map((r, i) => <li key={i}>{r.text}</li>)}</ul>
          {!['cancelled', 'refunded', 'delivered'].includes(o.status) && <p><button type="button" className="s-btn s-ghost" disabled={busy} onClick={() => act({ action: 'confirm_address' }, 'Send the customer a WhatsApp message asking them to confirm this address?')}>Ask customer to confirm address on WhatsApp</button>{o.address_confirm_sent_at && <span className="s-sub"> Sent {when(o.address_confirm_sent_at)}.</span>}</p>}
        </div>
      )}
      <p className="s-sub" data-location>
        <b>Delivery location:</b>{' '}
        {o.latitude != null && o.longitude != null
          ? <><a href={`https://www.google.com/maps/search/?api=1&query=${o.latitude},${o.longitude}`} target="_blank" rel="noopener noreferrer">Open in Google Maps</a> ({Number(o.latitude).toFixed(5)}, {Number(o.longitude).toFixed(5)}, {o.address_source === 'gps' ? 'customer\'s current GPS location' : o.address_source === 'google' ? 'Google address suggestion' : 'typed address'})</>
          : 'no pinned location was captured for this order.'}
      </p>
      {o.address_check_result === 'pass' && <p className="s-sub">Address check passed{o.address_source ? ` (${o.address_source === 'gps' ? 'current location' : o.address_source === 'google' ? 'Google suggestion' : 'typed'})` : ''}.</p>}
      {(data.edits || []).length > 0 && (
        <div className="a-alert" role="note">
          <b>The customer edited this order{o.edit_count > 1 ? ` ${o.edit_count} times` : ''}.</b> Last edit {when(o.edited_at)}.
          {data.edits.slice(0, 5).map((e) => <div key={e.id}><small>{when(e.created_at)}</small><ul>{(e.summary || []).map((t, i) => <li key={i}>{t}</li>)}</ul></div>)}
          <p className="s-sub">Check the items before you pack. The customer cannot edit once you mark the order shipped.</p>
        </div>
      )}
      <p className="s-error" role="status">{message}</p>

      {!pending && !closed && (
        <div className="a-actions">
          {o.status !== 'delivered' && o.status !== 'shipped' && <><B onClick={() => act({ action: 'stage', stage: 'confirmed' })}>Confirmed</B><B onClick={() => act({ action: 'stage', stage: 'packed' })}>Packed</B></>}
          {o.status !== 'delivered' && <B onClick={() => setShip({ courier: o.courier || '', trackingNumber: o.tracking_number || '', trackingUrl: o.tracking_url || '', resend: false })}>{o.status === 'shipped' ? 'Edit tracking' : 'Mark shipped'}</B>}
          {o.status === 'shipped' && <><B onClick={() => act({ action: 'stage', stage: 'out_for_delivery' })}>Out for delivery</B><B onClick={() => act({ action: 'deliver' }, 'Mark as delivered? The customer gets an email.')}>Delivered</B><B onClick={() => setOutcome({ action: 'rto', reason: '' })}>Mark RTO</B><B onClick={() => setOutcome({ action: 'refused', reason: '' })}>Refused at delivery</B></>}
          {o.payment_method === 'cod' && !o.cod_collected_at && ['shipped', 'delivered'].includes(o.status) && <B onClick={() => act({ action: 'collect_cod' }, `Confirm that ${rupees(o.due)} was collected?`)}>COD collected</B>}
        </div>
      )}
      <div className="a-actions">
        {!['cancelled', 'refunded', 'delivered', 'rto', 'refused'].includes(o.status) && <B onClick={() => setCancel('')}>Cancel order</B>}
        {['cancelled', 'delivered', 'rto', 'refused'].includes(o.status) && o.amount_paid > 0 && <B onClick={() => act({ action: 'refund' }, 'This only records the refund. Send the money first (Razorpay dashboard for online payments). Mark as refunded?')}>Mark refunded</B>}
        {data.canDelete && <B onClick={() => setRemove('')}>Delete permanently</B>}
      </div>

      <div className="a-cols">
        <section className="a-card">
          <h2>Items</h2>
          <ul className="s-mini">{o.items.map((i, n) => <li key={n}><img src={i.image} alt="" /><span>{i.name}<small>Size {i.size} × {i.qty}{i.short ? ' · NOT ENOUGH STOCK' : ''}</small></span><b>{rupees(i.price * i.qty)}</b></li>)}</ul>
          <p className="s-row"><span>Subtotal</span><span>{rupees(o.subtotal)}</span></p>
          {o.bundle_discount > 0 && <p className="s-row"><span>Element combo (20% off)</span><span>−{rupees(o.bundle_discount)}</span></p>}
          {o.prepaid_discount > 0 && <p className="s-row"><span>Prepaid discount</span><span>−{rupees(o.prepaid_discount)}</span></p>}
          {o.discount_amount > 0 && <p className="s-row"><span>Discount {o.discount_code}</span><span>−{rupees(o.discount_amount)}</span></p>}
          <p className="s-row"><span>Shipping</span><span>{rupees(o.shipping)}</span></p>
          {o.cod_fee > 0 && <p className="s-row"><span>COD charges</span><span>{rupees(o.cod_fee)}</span></p>}
          <p className="s-row s-big"><span>Total</span><span>{rupees(o.total)}</span></p>
          <p className="s-row"><span>Paid</span><span>{rupees(o.amount_paid)}</span></p>
          <p className="s-row"><span>Due</span><span>{rupees(o.due)}</span></p>
        </section>
        <section className="a-card">
          <h2>Deliver to</h2>
          <p><b>{o.name}</b><br />{o.address}<br />Near {o.landmark}<br />{o.city}, {o.state} {o.pincode}</p>
          <p><a href={'tel:+91' + o.phone}>+91 {o.phone}</a> · <a href={`https://wa.me/91${o.phone}`} target="_blank" rel="noopener noreferrer">WhatsApp</a><br /><a href={'mailto:' + o.email}>{o.email}</a></p>
          {o.tracking_number && <p>{o.courier}: {/^https?:/i.test(o.tracking_url) ? <a href={o.tracking_url} target="_blank" rel="noopener noreferrer">{o.tracking_number}</a> : o.tracking_number}</p>}
          <h2>History</h2>
          <p className="s-sub">Created {when(o.created_at)}{Object.entries(o.stage_times || {}).map(([k, v]) => <span key={k}><br />{k.replace(/_/g, ' ')}: {when(v)}</span>)}{o.cod_collected_at && <><br />COD collected: {when(o.cod_collected_at)}</>}{o.refunded_at && <><br />Refunded: {when(o.refunded_at)}</>}{o.cancel_reason && <><br />Reason: {o.cancel_reason}</>}</p>
          {o.razorpay_order_id && <p className="s-sub">Razorpay order {o.razorpay_order_id}{o.razorpay_payment_id && <><br />Payment {o.razorpay_payment_id}</>}</p>}
          {(data.sent || []).length > 0 && <><h2>WhatsApp messages</h2><p className="s-sub">{data.sent.map((m, i) => <span key={i}>{when(m.created_at)}: {({ order_placed: 'Order placed', order_shipped: 'Shipped', order_delivered: 'Delivered' })[m.kind] || m.kind}, {m.error_code ? `failed (${m.error_code})` : 'handed to WhatsApp'}<br /></span>)}</p></>}
          <h2>Visitor and recording</h2><VisitorTimeline v={data.visitor} />
          {data.whatsapp.length > 0 && <><h2>WhatsApp code delivery</h2><p className="s-sub">{data.whatsapp.map((w, i) => <span key={i}>{when(w.created_at)}: {w.status}{w.error_code ? ` (${w.error_code} ${w.error_text || ''})` : ''}<br /></span>)}</p></>}
          <h2>Staff notes</h2>
          <Input label="Only staff can see this" as="textarea" rows={3} value={notes ?? o.notes ?? ''} onChange={(e) => setNotes(e.target.value)} />
          {notes !== null && <B onClick={() => act({ action: 'note', notes })}>Save note</B>}
        </section>
      </div>

      {ship && (
        <Dialog title="Shipping details" onClose={() => setShip(null)}>
          <form className="s-form" onSubmit={(e) => { e.preventDefault(); act({ action: 'ship', ...ship }); }}>
            <Input label="Courier name" required value={ship.courier} onChange={(e) => setShip({ ...ship, courier: e.target.value })} />
            <Input label="AWB / tracking number" required value={ship.trackingNumber} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} />
            <Input label="Tracking link" required type="url" placeholder="https://" value={ship.trackingUrl} onChange={(e) => setShip({ ...ship, trackingUrl: e.target.value })} />
            {o.status === 'shipped' && <label className="a-check"><input type="checkbox" checked={ship.resend} onChange={(e) => setShip({ ...ship, resend: e.target.checked })} /><span>Email the customer again</span></label>}
            <p className="s-error">{message}</p>
            <button type="submit" className="s-btn s-full" disabled={busy}>{o.status === 'shipped' ? 'Save tracking' : 'Mark shipped and email customer'}</button>
          </form>
        </Dialog>
      )}
      {cancel !== null && (
        <Dialog title="Cancel order" onClose={() => setCancel(null)}>
          <form className="s-form" onSubmit={(e) => { e.preventDefault(); act({ action: 'cancel', reason: cancel }); }}>
            <Input label="Reason (the customer will see this)" required value={cancel} onChange={(e) => setCancel(e.target.value)} />
            <p className="s-sub">Stock goes back once. Money is not returned automatically.</p>
            <button type="submit" className="s-btn s-full" disabled={busy}>Cancel this order</button>
          </form>
        </Dialog>
      )}
      {outcome && (
        <Dialog title={outcome.action === 'rto' ? 'Mark as returned to us (RTO)' : 'Mark as refused at delivery'} onClose={() => setOutcome(null)}>
          <form className="s-form" onSubmit={(e) => { e.preventDefault(); act({ action: outcome.action, reason: outcome.reason }); }}>
            <Input label="Reason" required value={outcome.reason} onChange={(e) => setOutcome({ ...outcome, reason: e.target.value })} />
            <p className="s-sub">This is kept on the order. It also marks this phone, email and address as an earlier failure for future orders. Stock is not put back automatically.</p>
            <button type="submit" className="s-btn s-full" disabled={busy}>Save</button>
          </form>
        </Dialog>
      )}
      {remove !== null && (
        <Dialog title="Delete permanently" onClose={() => setRemove(null)}>
          <p>This cannot be undone. Tax records usually need orders to be kept, so cancel instead unless this is a test.</p>
          <Input label={`Type ${o.order_number} to confirm`} value={remove} onChange={(e) => setRemove(e.target.value)} />
          <button type="button" className="s-btn s-full" disabled={remove !== o.order_number} onClick={del}>Delete</button>
        </Dialog>
      )}
    </>
  );
}
