'use client';
import { useState } from 'react';
import { api, downloadFile, readCsvFile, Dialog } from './ui';
import { rupees } from '@/lib/format';

/** Bulk add and edit: download a sheet, change it, check the preview, then apply. */
export default function BulkProducts({ onClose, onDone }) {
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const download = async (file) => setMessage(await downloadFile('/api/admin/products/bulk' + (file ? '?file=' + file : '')));
  const choose = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    setPreview(null); setResult(null); setMessage(''); setFileName(f.name); setBusy(true);
    try {
      const text = await readCsvFile(f);
      const r = await api('/api/admin/products/bulk', { csv: text });
      if (r.ok) { setCsv(text); setPreview(r.data.preview); } else setMessage(r.data.error);
    } catch (err) { setMessage(err.message); }
    setBusy(false);
  };
  const apply = async () => {
    setBusy(true); setMessage('');
    const r = await api('/api/admin/products/bulk', { csv, apply: true });
    setBusy(false);
    if (!r.ok) { setMessage(r.data.error + ' Upload the file again to see what was saved.'); return; }
    setResult(r.data.result); setPreview(null); onDone();
  };
  const total = preview ? preview.create.length + preview.update.length : 0;

  return (
    <Dialog wide title="Bulk add and edit products" onClose={onClose}>
      <h3 className="a-step">1. Get a sheet</h3>
      <div className="a-actions">
        <button type="button" className="s-btn s-ghost" onClick={() => download('')}>Download all products</button>
        <button type="button" className="s-btn s-ghost" onClick={() => download('template')}>Blank template</button>
      </div>
      <h3 className="a-step">2. Edit it</h3>
      <ul className="a-notes">
        <li><b>slug</b> finds the product. An existing slug is edited; a new one is added.</li>
        <li>An empty cell changes nothing. Write <b>[clear]</b> to empty a value.</li>
        <li>Separate several photos, details, colours or tags with <b>|</b></li>
        <li>For photo links, upload in <b>Media</b> first, then paste the links.</li>
        <li>New products need a name, price and <b>new_product_sizes</b> (like 30:5 | 32:8). They stay hidden unless <b>active</b> is yes.</li>
        <li>Stock of existing products is never changed here. Use <b>Inventory</b>.</li>
        <li>Save as <b>CSV UTF-8</b>.</li>
      </ul>
      <h3 className="a-step">3. Upload and check</h3>
      <div className="a-actions"><label className="s-btn a-file">{busy ? 'Please wait…' : 'Choose CSV file'}<input type="file" accept=".csv,text/csv" disabled={busy} onChange={choose} /></label>{fileName && <span className="s-sub">{fileName}</span>}</div>
      <p className="s-error" role="alert">{message}</p>
      {preview && (
        <>
          <p><b>{preview.create.length}</b> to add · <b>{preview.update.length}</b> to edit · {preview.same} unchanged · {preview.errors.length} with errors. Nothing is saved yet.</p>
          {preview.errors.length > 0 && <ul className="a-problems">{preview.errors.map((x) => <li key={x}>{x}</li>)}</ul>}
          {preview.warnings.map((x) => <p key={x} className="a-warn">{x}</p>)}
          {preview.ignored.length > 0 && <p className="a-warn">These columns are not recognised and will be ignored: {preview.ignored.join(', ')}</p>}
          <ul className="a-plan">
            {preview.create.map((p) => <li key={p.slug}><b>New: {p.name}</b> <small>{rupees(p.price)} · {p.visible ? 'visible in the shop' : 'hidden'}</small></li>)}
            {preview.update.map((p) => <li key={p.slug}><b>{p.name}</b><ul>{p.changes.map((c) => <li key={c.field}>{c.field.replace(/_/g, ' ')}: <del>{c.from}</del> → <ins>{c.to}</ins></li>)}</ul></li>)}
          </ul>
          <div className="a-actions"><button type="button" className="s-btn" disabled={busy || !total} onClick={apply}>{busy ? 'Saving…' : `Apply ${total} product${total === 1 ? '' : 's'}${preview.errors.length ? ' (skip error rows)' : ''}`}</button></div>
        </>
      )}
      {result && (
        <div role="status">
          <p className="a-good"><b>Added {result.created}, edited {result.updated}.</b> The shop shows changes within a few minutes.</p>
          {result.failed.length > 0 && <ul className="a-problems">{result.failed.map((x) => <li key={x}>{x}</li>)}</ul>}
        </div>
      )}
    </Dialog>
  );
}
