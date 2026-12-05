'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { api, load, save, track } from './client';
import { pixel } from './pixel';
import { lineData } from '@/lib/meta-pixel';
import { newBundleId } from '@/lib/bundle';
import Modal, { CloseIcon } from './Modal';
import CartDrawer from './CartDrawer';
import CheckoutForm from './CheckoutForm';
import TrackForm from './TrackForm';
import PolicyText from './PolicyText';
import { ContactCard } from './FooterLinks';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);
const lineKey = (l) => [l.productId, l.size, l.color || '', l.bundle || ''].join('|');

export default function StoreProvider({ settings, menu, policies, googleOn = false, children }) {
  const path = usePathname();
  const [cart, setCart] = useState([]);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState(null); // 'bag' | 'checkout' | 'track'
  const [policy, setPolicy] = useState(null);
  const [wished, setWished] = useState([]);

  useEffect(() => {
    setCart(load('brhma_cart', [])); setReady(true);
    const sync = (e) => { if (e.key === 'brhma_cart') setCart(load('brhma_cart', [])); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => { if (ready) save('brhma_cart', cart); }, [cart, ready]);
  useEffect(() => { setPanel(null); }, [path]);

  // Wishlist is only fetched for signed-in visitors.
  useEffect(() => {
    if (!document.cookie.includes('sb-')) return;
    api('/api/account').then((r) => { if (r.ok && r.data.user) setWished(r.data.wishlist.map((p) => p.slug)); });
  }, []);

  // Policy pop-ups are linkable: /anything#policy-terms
  useEffect(() => {
    const read = () => {
      const m = location.hash.match(/^#policy-([a-z-]+)$/);
      setPolicy(m ? policies.find((p) => p.slug === m[1]) || null : null);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [policies, path]);
  const openPolicy = useCallback((slug) => { history.replaceState(history.state, '', '#policy-' + slug); setPolicy(policies.find((p) => p.slug === slug) || null); }, [policies]);
  const closePolicy = useCallback(() => { history.replaceState(history.state, '', location.pathname + location.search); setPolicy(null); }, []);

  const put = useCallback((product, size) => {
    const line = { productId: product.id, slug: product.k, name: product.n, image: product.img, price: product.price, size, color: '', qty: 1, max: Number(product.sizes?.[size]) || 1 };
    setCart((old) => {
      const found = old.find((l) => lineKey(l) === lineKey(line));
      if (!found) return [...old, line];
      return old.map((l) => (l === found ? { ...l, ...line, qty: Math.min(10, line.max, l.qty + 1) } : l));
    });
    track('cart');
    pixel('AddToCart', lineData([{ id: product.k, price: product.price, qty: 1 }]));
  }, []);

  const actions = useMemo(() => ({
    add: (product, size) => { put(product, size); setPanel('bag'); },
    buy: (product, size) => {
      // "Buy now" adds the item once, then goes straight to checkout.
      setCart((old) => (old.some((l) => l.productId === product.id && l.size === size) ? old : [...old, { productId: product.id, slug: product.k, name: product.n, image: product.img, price: product.price, size, color: '', qty: 1, max: Number(product.sizes?.[size]) || 1 }]));
      track('cart'); pixel('AddToCart', lineData([{ id: product.k, price: product.price, qty: 1 }])); setPanel('checkout');
    },
    // The element combo: a hoodie and its matching cargo jogger, each in its own size, added together. The 20% is worked out by the server.
    addBundle: (hoodie, hoodieSize, jogger, joggerSize, then = 'bag') => {
      const bundle = newBundleId();
      const mk = (p, size) => ({ productId: p.id, slug: p.k, name: p.n, image: p.img, price: p.price, size, color: '', qty: 1, max: 1, bundle });
      setCart((old) => [...old, mk(hoodie, hoodieSize), mk(jogger, joggerSize)]);
      track('cart');
      pixel('AddToCart', lineData([{ id: hoodie.k, price: hoodie.price, qty: 1 }, { id: jogger.k, price: jogger.price, qty: 1 }]));
      setPanel(then);
    },
    buyBundle: (hoodie, hoodieSize, jogger, joggerSize) => actions.addBundle(hoodie, hoodieSize, jogger, joggerSize, 'checkout'),
    openBag: () => setPanel('bag'),
    openCheckout: () => setPanel(location.pathname === '/checkout' ? null : 'checkout'),
    openTrack: () => setPanel('track'),
    openContact: () => setPanel('contact'),
    closePanel: () => setPanel(null),
    wish: async (product, on) => {
      const r = await api('/api/wishlist', { productId: product.id, on });
      if (r.ok) { setWished((w) => (on ? [...new Set([...w, product.k])] : w.filter((s) => s !== product.k))); if (on) pixel('AddToWishlist', lineData([{ id: product.k, price: product.price, qty: 1 }])); }
      return r.ok ? { ok: true } : { ok: false, error: r.data.error };
    },
    share: async (product) => {
      const url = location.origin + '/products/' + product.k;
      try {
        if (navigator.share) { await navigator.share({ title: 'BRHMA ' + product.n, url }); return ''; }
        await navigator.clipboard.writeText(url); return 'Link copied.';
      } catch (e) { return e?.name === 'AbortError' ? '' : 'Copy this link: ' + url; }
    },
    checkPin: async (pin) => {
      const r = await api('/api/pin?pin=' + pin);
      if (!r.ok || !r.data.ok) return 'We could not look up that PIN code. You can still enter your city and state at checkout.';
      if (r.data.serviceable === false) return 'Sorry, we cannot deliver to this PIN code yet.';
      const days = String(settings.store.delivery_days || '');
      return [`${r.data.city}, ${r.data.state}.`, days && !days.startsWith('[') ? `Delivery usually takes ${days} business days after dispatch.` : '', settings.commerce.cod_enabled && r.data.codOk !== false ? 'Cash on delivery is available.' : 'Online payment only for this PIN code.'].filter(Boolean).join(' ');
    },
  }), [put, settings]);

  const setQty = useCallback((key, qty) => setCart((old) => old.map((l) => (lineKey(l) === key && !l.bundle ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l))), []);
  // Removing one half of an element combo removes both, so the discount never stays on a single piece.
  const remove = useCallback((key) => setCart((old) => { const hit = old.find((l) => lineKey(l) === key); return old.filter((l) => (hit?.bundle ? l.bundle !== hit.bundle : lineKey(l) !== key)); }), []);
  const clear = useCallback(() => setCart([]), []);
  const count = cart.reduce((s, l) => s + l.qty, 0);

  const value = { googleOn, settings, menu, policies, cart, count, ready, wished, actions, setQty, remove, clear, setCart, openPolicy, lineKey };
  return (
    <Ctx.Provider value={value}>
      {children}
      {panel === 'bag' && <Modal side label="Your bag" onClose={actions.closePanel}><CartDrawer /></Modal>}
      {panel === 'checkout' && (
        <Modal label="Checkout" className="s-checkout" onClose={actions.closePanel}>
          <header className="s-head"><h2>Checkout</h2><button type="button" className="s-x" aria-label="Close checkout" onClick={actions.closePanel}><CloseIcon /></button></header>
          <div className="s-body"><CheckoutForm /></div>
        </Modal>
      )}
      {panel === 'track' && (
        <Modal label="Track order" onClose={actions.closePanel}>
          <header className="s-head"><h2>Track order</h2><button type="button" className="s-x" aria-label="Close" onClick={actions.closePanel}><CloseIcon /></button></header>
          <div className="s-body"><TrackForm /></div>
        </Modal>
      )}
      {panel === 'contact' && (
        <Modal label="Contact us" onClose={actions.closePanel}>
          <header className="s-head"><h2>Contact us</h2><button type="button" className="s-x" aria-label="Close" onClick={actions.closePanel}><CloseIcon /></button></header>
          <div className="s-body"><ContactCard /></div>
        </Modal>
      )}
      {policy && (
        <Modal label={policy.title} className="s-wide" onClose={closePolicy}>
          <header className="s-head"><h2>{policy.title}</h2><button type="button" className="s-x" aria-label="Close" onClick={closePolicy}><CloseIcon /></button></header>
          <div className="s-body"><PolicyText body={policy.body} /></div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}
