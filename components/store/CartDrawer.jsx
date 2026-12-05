'use client';
import { useStore } from './StoreProvider';
import { CloseIcon } from './Modal';
import { rupees } from '@/lib/format';
import { bundleDiscount } from '@/lib/bundle';

export const BagIcon = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5.5 8h13l-1 12.500h-11zM9 8V6.500a3 3 0 0 1 6 0V8" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export default function CartDrawer() {
  const { cart, count, actions, setQty, remove, settings, lineKey } = useStore();
  const gross = cart.reduce((s, l) => s + l.price * l.qty, 0);
  const combo = bundleDiscount(cart);
  const subtotal = gross - combo;
  const gap = settings.commerce.free_shipping_min - subtotal;
  const progress = Math.min(100, Math.round((subtotal / Math.max(1, settings.commerce.free_shipping_min)) * 100));
  return (
    <>
      <header className="s-head">
        <h2><span className="s-bagicon"><BagIcon /><b aria-label={`${count} items`}>{count}</b></span> Your bag</h2>
        <button type="button" className="s-x" aria-label="Close bag" onClick={actions.closePanel}><CloseIcon /></button>
      </header>
      <div className="s-body">
        {!cart.length && <div className="s-empty"><p>Your bag is empty.</p><a className="s-btn" href="/products/orbit">Shop Drop 01</a></div>}
        <ul className="s-lines">
          {cart.map((l) => {
            const k = lineKey(l);
            return (
              <li key={k}>
                <a href={'/products/' + l.slug}><img src={l.image} alt="" /></a>
                <div>
                  <p className="s-name">{l.name}</p>
                  <p className="s-sub">Size {l.size}{l.color ? `, ${l.color}` : ''}</p>
                  {l.bundle ? <p className="s-sub s-combo">Element combo · 20% off</p> : (
                  <div className="s-qty">
                    <button type="button" aria-label={`Fewer ${l.name}`} disabled={l.qty <= 1} onClick={() => setQty(k, l.qty - 1)}>−</button>
                    <span aria-live="polite">{l.qty}</span>
                    <button type="button" aria-label={`More ${l.name}`} disabled={l.qty >= Math.min(10, l.max || 10)} onClick={() => setQty(k, l.qty + 1)}>+</button>
                  </div>)}
                </div>
                <div className="s-right">
                  <p>{rupees(l.price * l.qty)}</p>
                  <button type="button" className="s-link" onClick={() => remove(k)}>{l.bundle ? 'Remove combo' : 'Remove'}</button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {cart.length > 0 && (
        <footer className="s-foot">
          <p className="s-free">{gap > 0 ? `Add ${rupees(gap)} more for free shipping` : 'You have free shipping'}</p>
          <div className="s-meter" aria-hidden="true"><i style={{ width: progress + '%' }} /></div>
          {combo > 0 && <p className="s-row"><span>Element combo (20% off)</span><span>−{rupees(combo)}</span></p>}
          <p className="s-row s-big"><span>Subtotal</span><span>{rupees(subtotal)}</span></p>
          <button type="button" className="s-btn s-full" onClick={actions.openCheckout}>Checkout</button>
        </footer>
      )}
    </>
  );
}
