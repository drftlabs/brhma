'use client';
import { useEffect, useState } from 'react';
import { api } from './client';
import OrderView from './OrderView';

export default function TrackForm() {
  const [orderNumber, setNumber] = useState('');
  const [contact, setContact] = useState('');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { const o = new URLSearchParams(location.search).get('o'); if (o) setNumber(o); }, []);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setOrder(null);
    const r = await api('/api/track', { orderNumber, contact });
    setBusy(false);
    if (r.ok) setOrder(r.data.order); else setError(r.data.error);
  };
  return (
    <>
      <form className="s-form" onSubmit={submit}>
        <div className="s-field"><label htmlFor="tr-number">Order number</label><input id="tr-number" value={orderNumber} onChange={(e) => setNumber(e.target.value)} placeholder="BR-100245" autoCapitalize="characters" required /></div>
        <div className="s-field"><label htmlFor="tr-contact">Email or phone</label><input id="tr-contact" value={contact} onChange={(e) => setContact(e.target.value)} required /></div>
        <button type="submit" className="s-btn s-full" disabled={busy}>{busy ? 'Looking…' : 'Track order'}</button>
        {error && <p className="s-error" role="alert">{error}</p>}
      </form>
      {order && <OrderView order={order} />}
    </>
  );
}
