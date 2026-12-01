'use client';
import { useMemo, useState } from 'react';
import { api, downloadFile, readCsvFile, Check } from './ui';

const bySize = (a, b) => a.localeCompare(b, undefined, { numeric: true });

/** Every product and size in one grid. Only the cells you change are saved. */
export function StockGrid({ products, onSaved, say }) {
  const [edits, setEdits] = useState({});
  const [amount, setAmount] = useState('');
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const sizes = useMemo(() => [...new Set(products.flatMap((p) => Object.keys(p.sizes || {})))].sort(bySize), [products]);
  const cells = products.flatMap((p) => Object.keys(p.sizes || {}).map((size) => ({ p, size, key: p.id + '|' + size, live: Number(p.sizes[size]) || 0 })));
  const changed = cells.filter((c) => edits[c.key] !== undefined && edits[c.key] !== String(c.live));
  const invalid = changed.some((c) => !/^\d{1,6}$/.test(edits[c.key]));

  const bulk = (mode) => {
    if (!/^\d{1,6}$/.test(amount)) { say('Type a whole number first.'); return; }
    const next = { ...edits };
    for (const c of cells) {
      if (picked.length && !picked.includes(c.p.id)) continue;
      const now = /^\d+$/.test(next[c.key] ?? '') ? Number(next[c.key]) : c.live;
      next[c.key] = String(mode === 'set' ? Number(amount) : now + Number(amount));
    }
    setEdits(next); say('Filled in below. Check the numbers, then save.');
  };
  const save = async () => {
    setBusy(true);
    const r = await api('/api/admin/inventory/bulk', { changes: changed.map((c) => ({ id: c.p.id, size: c.size, expected: c.live, value: Number(edits[c.key]) })) });
    setBusy(false);
    if (!r.ok) { say(r.data.error); return; }
    setEdits({});
    say(`${r.data.result.applied} stock numbers saved. ${r.data.result.skipped.join(' ')}`);
    onSaved();
  };

  return (
    <>
      <div className="a-filters">
        <input aria-label="Quantity to apply" inputMode="numeric" placeholder={picked.length ? `Quantity for ${picked.length} selected` : 'Quantity for all products'} value={amount} onChange={(e) => setAmount(e.target.value.trim())} />
        <button type="button" className="s-btn s-ghost" onClick={() => bulk('add')}>Add to stock</button>
        <button type="button" className="s-btn s-ghost" onClick={() => bulk('set')}>Set stock to</button>
      </div>
      <div className="a-scroll">
        <table className="a-grid">
          <thead><tr><th scope="col">Product (tick to select)</th>{sizes.map((s) => <th key={s} scope="col">{s}</th>)}<th scope="col">Total</th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <th scope="row"><Check label={p.name + (p.active ? '' : ' (hidden)')} checked={picked.includes(p.id)} onChange={(on) => setPicked(on ? [...picked, p.id] : picked.filter((x) => x !== p.id))} /></th>
                {sizes.map((s) => {
                  if (p.sizes?.[s] === undefined) return <td key={s}>–</td>;
                  const key = p.id + '|' + s; const value = edits[key] ?? String(p.sizes[s]);
                  const dirty = value !== String(p.sizes[s]);
                  return <td key={s}><input aria-label={`${p.name} size ${s}`} inputMode="numeric" className={(dirty ? 'a-changed ' : '') + (Number(value) <= p.low_stock ? 'a-lowcell' : '')} value={value} onChange={(e) => setEdits({ ...edits, [key]: e.target.value.trim() })} /></td>;
                })}
                <td><b>{Object.keys(p.sizes || {}).reduce((n, s) => n + (Number(edits[p.id + '|' + s] ?? p.sizes[s]) || 0), 0)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="s-sub">Changed cells have a thick border. Red numbers are low stock. To add a new size, use “One by one” or the stock file.</p>
      <div className="a-sticky">
        <button type="button" className="s-btn" disabled={busy || !changed.length || invalid} onClick={save}>{busy ? 'Saving…' : `Save ${changed.length} change${changed.length === 1 ? '' : 's'}`}</button>
        <button type="button" className="s-btn s-ghost" disabled={!Object.keys(edits).length} onClick={() => setEdits({})}>Undo all</button>
        {invalid && <span className="s-error">Use whole numbers, 0 or more.</span>}
      </div>
    </>
  );
}

export function StockFile({ onSaved }) {
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const choose = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setPreview(null); setResult(null); setMessage(''); setBusy(true);
    try {
      const text = await readCsvFile(f);
      const r = await api('/api/admin/inventory/bulk', { csv: text });
      if (r.ok) { setCsv(text); setPreview(r.data.preview); } else setMessage(r.data.error);
    } catch (err) { setMessage(err.message); }
    setBusy(false);
  };
  const apply = async () => {
    setBusy(true); setMessage('');
    const r = await api('/api/admin/inventory/bulk', { csv, apply: true });
    setBusy(false);
    if (!r.ok) { setMessage(r.data.error); return; }
    setResult({ ...r.data.result, conflicts: r.data.preview.conflicts }); setPreview(null); onSaved();
  };
  return (
    <section className="a-card">
      <h2>Stock file</h2>
      <ol className="a-notes">
        <li>Download the stock file.</li>
        <li>Fill <b>new_stock</b> (the new number) or <b>add_stock</b> (a delivery). Leave other rows empty. Do not edit current_stock.</li>
        <li>Upload it and check the preview. If a size sold since the download, that row is skipped.</li>
      </ol>
      <div className="a-actions">
        <button type="button" className="s-btn s-ghost" onClick={async () => setMessage(await downloadFile('/api/admin/inventory/bulk'))}>Download stock file</button>
        <label className="s-btn a-file">{busy ? 'Please wait…' : 'Upload stock file'}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={choose} /></label>
      </div>
      <p className="s-error" role="alert">{message}</p>
      {preview && (
        <>
          <p><b>{preview.changes.length}</b> to change · {preview.same} unchanged · {preview.conflicts.length} out of date · {preview.errors.length} errors. Nothing is saved yet.</p>
          {[...preview.errors, ...preview.conflicts].length > 0 && <ul className="a-problems">{[...preview.errors, ...preview.conflicts].map((x) => <li key={x}>{x}</li>)}</ul>}
          <ul className="a-plan">{preview.changes.map((c) => <li key={c.id + c.size}>{c.name}, size {c.size}: <del>{c.expected ?? 'new size'}</del> → <ins>{c.value}</ins></li>)}</ul>
          <button type="button" className="s-btn" disabled={busy || !preview.changes.length} onClick={apply}>{busy ? 'Saving…' : `Apply ${preview.changes.length} changes`}</button>
        </>
      )}
      {result && <div role="status"><p className="a-good"><b>{result.applied} stock numbers saved.</b></p>{[...result.skipped, ...result.conflicts].length > 0 && <ul className="a-problems">{[...result.skipped, ...result.conflicts].map((x) => <li key={x}>{x}</li>)}</ul>}</div>}
    </section>
  );
}
