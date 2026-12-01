'use client';
import { useState } from 'react';
import { api, useData, Status, Title } from './ui';

function Row({ product, onSaved, say }) {
  const [sizes, setSizes] = useState(product.sizes || {});
  const [low, setLow] = useState(product.low_stock);
  const [size, setSize] = useState('');
  const dirty = JSON.stringify(sizes) !== JSON.stringify(product.sizes || {}) || String(low) !== String(product.low_stock);
  const save = async () => {
    const r = await api('/api/admin/inventory', { id: product.id, sizes, was: product.sizes, low_stock: low }, 'PATCH');
    say(r.ok ? product.name + ' saved.' : r.data.error); onSaved();
  };
  const keys = Object.keys(sizes).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return (
    <section className="a-card">
      <h2>{product.name} <small>{product.sku}{product.active ? '' : ' · hidden'}</small></h2>
      <div className="a-stock">
        {keys.map((k) => (
          <label key={k} className={Number(sizes[k]) <= Number(low) ? 'a-low' : ''}>
            <span>Size {k}{Number(sizes[k]) === 0 ? ' · sold out' : Number(sizes[k]) <= Number(low) ? ' · low' : ''}</span>
            <input type="number" min="0" inputMode="numeric" value={sizes[k]} onChange={(e) => setSizes({ ...sizes, [k]: e.target.value === '' ? '' : Number(e.target.value) })} />
          </label>
        ))}
        <label><span>Warn at</span><input type="number" min="0" inputMode="numeric" value={low} onChange={(e) => setLow(e.target.value)} /></label>
      </div>
      <div className="a-actions">
        <input aria-label={'New size for ' + product.name} placeholder="New size" value={size} onChange={(e) => setSize(e.target.value)} />
        <button type="button" className="s-btn s-ghost" disabled={!size.trim() || sizes[size.trim()] !== undefined} onClick={() => { setSizes({ ...sizes, [size.trim()]: 0 }); setSize(''); }}>Add size</button>
        <button type="button" className="s-btn" disabled={!dirty} onClick={save}>Save stock</button>
      </div>
    </section>
  );
}
export default function Inventory() {
  const { data, error, loading, reload } = useData('/api/admin/inventory');
  const [message, setMessage] = useState('');
  return (
    <>
      <Title>Inventory</Title>
      <p className="s-sub">Stock goes down when an order is confirmed and comes back once if it is cancelled.</p>
      <p className="s-error" role="status">{message}</p>
      <Status loading={loading} error={error} />
      {data?.rows.map((p) => <Row key={p.id + JSON.stringify(p.sizes) + p.low_stock} product={p} onSaved={reload} say={setMessage} />)}
    </>
  );
}
