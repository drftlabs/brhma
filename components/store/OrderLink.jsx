'use client';
import { sortedSizes } from '@/lib/sizes';
import { useCallback, useEffect, useState } from 'react';
import { api } from './client';
import OrderView from './OrderView';
import { rupees } from '@/lib/format';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The page behind the WhatsApp link: the order, its tracking, and (until it ships) a way to change it. */
export default function OrderLink({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [done, setDone] = useState('');
  const load = useCallback(async () => {
    const r = await api(`/api/o/${token}`);
    if (r.ok) setData(r.data); else setError(r.data.error || 'This link could not be opened.');
  }, [token]);
  useEffect(() => { load(); }, [load]);
  if (error) return <p className="s-error" role="alert">{error}</p>;
  if (!data) return <p className="s-sub" role="status">Loading your order…</p>;
  return (
    <>
      {done && <p className="s-sub" role="status"><b>{done}</b></p>}
      <OrderView order={data.order} />
      {data.editable && !editing && <button type="button" className="s-btn s-ghost s-full" onClick={() => { setEditing(true); setDone(''); }}>Change this order</button>}
      {!data.editable && data.reason && <p className="s-sub">{data.reason}</p>}
      {data.editable && !editing && <p className="s-sub">You can change sizes, quantities, items or the delivery address until your order ships.</p>}
      {editing && <Editor token={token} data={data} onCancel={() => setEditing(false)} onSaved={async (msg) => { setEditing(false); setDone(msg); await load(); window.scrollTo({ top: 0 }); }} />}
    </>
  );
}

function Editor({ token, data, onCancel, onSaved }) {
  const [items, setItems] = useState(data.items);
  const [addr, setAddr] = useState({ house: data.address.house, area: data.address.area, landmark: data.address.landmark, pincode: data.address.pincode });
  const [view, setView] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const byId = (id) => data.catalogue.find((p) => p.id === id);
  const itemsChanged = !same(items.map((i) => [i.productId, i.size, i.color, i.qty, i.bundle || '']), data.items.map((i) => [i.productId, i.size, i.color, i.qty, i.bundle || '']));
  const body = (save) => ({ ...(itemsChanged ? { items: items.map((i) => ({ productId: i.productId, size: i.size, color: i.color, qty: i.qty, bundle: i.bundle || '' })) } : {}), address: addr, save });

  // Price the change as the customer types, so the new total is never a surprise.
  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await api(`/api/o/${token}`, body(false));
      if (r.ok) { setView(r.data); setError(''); setErrors({}); } else { setView(null); setError(r.data.error || ''); setErrors(r.data.fields || {}); }
    }, 400);
    return () => clearTimeout(t);
  }, [items, addr]); // eslint-disable-line react-hooks/exhaustive-deps

  const setLine = (n, patch) => setItems((l) => l.map((x, i) => (i === n ? { ...x, ...patch } : x)));
  const sizesFor = (i) => { const p = byId(i.productId); return p ? sortedSizes(p.sizes).filter((s) => p.sizes[s] > 0 || s === i.size) : [i.size]; };
  const maxQty = (i) => i.bundle ? 1 : Math.min(10, Number(byId(i.productId)?.sizes?.[i.size]) || i.qty);
  const add = (id) => {
    const p = byId(id); if (!p) return;
    const size = sortedSizes(p.sizes).find((s) => p.sizes[s] > 0); if (!size) return;
    setItems((l) => [...l, { productId: p.id, name: p.name, image: p.image, price: p.price, size, color: p.colors[0] || '', qty: 1 }]);
  };
  const save = async () => {
    setBusy(true); setError('');
    const r = await api(`/api/o/${token}`, body(true));
    setBusy(false);
    if (r.ok) onSaved('Your order was updated. We have let the team know.'); else { setError(r.data.error || 'Could not save.'); setErrors(r.data.fields || {}); }
  };
  const canSave = view?.changed && !view.blocked && !busy;
  return (
    <section className="s-form" aria-label="Change your order">
      <h3>Change your order</h3>
      {items.map((i, n) => (
        <div key={n} className="s-card">
          <p><b>{i.name}</b> <small>{rupees(i.price)} each{i.bundle ? ' · element combo, 20% off' : ''}</small></p>
          <div className="s-field"><label htmlFor={`sz${n}`}>Size</label><select id={`sz${n}`} value={i.size} onChange={(e) => setLine(n, { size: e.target.value })}>{sizesFor(i).map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
          {(byId(i.productId)?.colors || []).length > 0 && <div className="s-field"><label htmlFor={`cl${n}`}>Colour</label><select id={`cl${n}`} value={i.color} onChange={(e) => setLine(n, { color: e.target.value })}>{byId(i.productId).colors.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>}
          <div className="s-field"><label htmlFor={`q${n}`}>Quantity</label><select id={`q${n}`} value={i.qty} onChange={(e) => setLine(n, { qty: Number(e.target.value) })}>{Array.from({ length: Math.max(1, maxQty(i)) }, (_, k) => k + 1).map((q) => <option key={q} value={q}>{q}</option>)}</select></div>
          {items.length > 1 && <button type="button" className="s-link" onClick={() => setItems((l) => l.filter((_, k) => k !== n))}>Remove this item</button>}
        </div>
      ))}
      <div className="s-field"><label htmlFor="add-item">Add another item</label>
        <select id="add-item" value="" onChange={(e) => { if (e.target.value) add(e.target.value); }}><option value="">Choose a product…</option>{data.catalogue.filter((p) => Object.values(p.sizes).some((n) => n > 0)).map((p) => <option key={p.id} value={p.id}>{p.name} · {rupees(p.price)}</option>)}</select>
      </div>
      <h4>Delivery address</h4>
      {[['house', 'House or flat number'], ['area', 'Area'], ['landmark', 'Landmark'], ['pincode', 'PIN code']].map(([k, label]) => (
        <div className="s-field" key={k}><label htmlFor={'ad-' + k}>{label}</label><input id={'ad-' + k} value={addr[k]} inputMode={k === 'pincode' ? 'numeric' : undefined} maxLength={k === 'pincode' ? 6 : 120} onChange={(e) => setAddr((a) => ({ ...a, [k]: e.target.value }))} aria-invalid={Boolean(errors[k])} />{errors[k] && <small className="s-error">{errors[k]}</small>}</div>
      ))}
      <p className="s-sub">{data.address.city}, {data.address.state}. To change your name or phone number, message us.</p>
      {view && (
        <div className="s-card" aria-live="polite">
          {view.changed ? <><b>What will change</b><ul>{view.summary.map((t, i) => <li key={i}>{t}</li>)}</ul><p className="s-row s-big"><span>New total</span><span>{rupees(view.totals.total)}</span></p></> : <p className="s-sub">Nothing changed yet.</p>}
          {view.blocked && <p className="s-error" role="alert">{view.blocked}</p>}
        </div>
      )}
      {error && <p className="s-error" role="alert">{error}</p>}
      <button type="button" className="s-btn s-full" disabled={!canSave} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
      <button type="button" className="s-btn s-ghost s-full" onClick={onCancel}>Cancel</button>
    </section>
  );
}
