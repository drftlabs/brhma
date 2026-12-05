import { rupees, when } from '@/lib/format';

export default function OrderView({ order: o }) {
  return (
    <div className="s-order">
      <h3>Order {o.orderNumber}</h3>
      <ol className="s-timeline">
        {o.steps.map((s) => <li key={s.key} className={s.done ? 's-done' : ''}><span>{s.label}</span>{s.at && s.done && <small>{when(s.at)}</small>}</li>)}
      </ol>
      {o.trackingNumber && (
        <div className="s-card">
          <p>Courier: <b>{o.courier}</b></p>
          <p>AWB / tracking number: {o.trackingUrl ? <a href={o.trackingUrl} target="_blank" rel="noopener noreferrer">{o.trackingNumber}</a> : <b>{o.trackingNumber}</b>}</p>
        </div>
      )}
      <ul className="s-mini">
        {o.items.map((i, n) => <li key={n}><img src={i.image} alt="" /><span>{i.name}<small>Size {i.size} × {i.qty}</small></span><b>{rupees(i.price * i.qty)}</b></li>)}
      </ul>
      <p className="s-row"><span>Subtotal</span><span>{rupees(o.subtotal)}</span></p>
      {o.prepaidDiscount > 0 && <p className="s-row"><span>Prepaid discount</span><span>−{rupees(o.prepaidDiscount)}</span></p>}
      {o.bundleDiscount > 0 && <p className="s-row"><span>Element combo (20% off)</span><span>−{rupees(o.bundleDiscount)}</span></p>}
      {o.discount > 0 && <p className="s-row"><span>Discount</span><span>−{rupees(o.discount)}</span></p>}
      <p className="s-row"><span>Shipping</span><span>{o.shipping ? rupees(o.shipping) : 'Free'}</span></p>
      {o.codFee > 0 && <p className="s-row"><span>COD charges</span><span>{rupees(o.codFee)}</span></p>}
      <p className="s-row s-big"><span>Total</span><span>{rupees(o.total)}</span></p>
      <p className="s-row"><span>Payment</span><span>{o.payment}</span></p>
      <p className="s-row"><span>Amount paid</span><span>{rupees(o.amountPaid)}</span></p>
      {o.due > 0 && <p className="s-row s-big"><span>Due on delivery</span><span>{rupees(o.due)}</span></p>}
      <div className="s-card"><p><b>{o.address.name}</b><br />{o.address.address}<br />Near {o.address.landmark}<br />{o.address.city}, {o.address.state} {o.address.pincode}</p></div>
    </div>
  );
}
