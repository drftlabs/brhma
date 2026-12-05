'use client';
import { useEffect, useState } from 'react';
import { api, save } from './client';

/** Opens from the WhatsApp reminder: puts the saved bag back on this phone and goes to checkout with the discount code ready. */
export default function RecoverBag({ token }) {
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    api('/api/recover', { token }).then((r) => {
      if (!live) return;
      if (!r.ok) { setError(r.data.error || 'This link could not be opened.'); return; }
      save('brhma_cart', r.data.cart);
      window.location.replace('/checkout' + (r.data.code ? '?code=' + encodeURIComponent(r.data.code) : ''));
    });
    return () => { live = false; };
  }, [token]);
  return error ? <p className="s-error" role="alert">{error} <a href="/">Go to the shop</a></p> : <p className="s-sub" role="status">Putting your bag back…</p>;
}
