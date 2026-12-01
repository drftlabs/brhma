'use client';
import { useState } from 'react';
import { api, useData, Status, Title, uploadImage, fitImage, saveCsv } from './ui';
import { groupByProduct, productImagesCsv, linksCsv } from '@/lib/image-links';

const LIMIT = 4 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

export default function Media() {
  const { data, error, loading, reload } = useData('/api/admin/media');
  const [message, setMessage] = useState('');
  const [batch, setBatch] = useState({ total: 0, done: [], failed: [] });
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState([]);
  const [over, setOver] = useState(false);

  const send = async (list) => {
    if (busy || !list.length) return;
    const files = [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    setBusy(true); setMessage('');
    const done = new Array(files.length); const failed = []; let next = 0;
    const report = () => setBatch({ total: files.length, done: done.filter(Boolean), failed: [...failed] });
    report();
    // Two at a time. One bad file does not stop the others.
    const worker = async () => {
      while (next < files.length) {
        const i = next++; const original = files[i];
        const fail = (why) => failed.push({ source: original, file: original.name, why });
        if (!TYPES.includes(original.type)) fail('Use a JPG, PNG, WebP or AVIF image.');
        else {
          const { file, shrunk } = await fitImage(original);
          const r = file.size > LIMIT ? { ok: false, data: { error: 'Larger than 4 MB and could not be made smaller.' } } : await uploadImage(file);
          if (r.ok) done[i] = { file: original.name, url: r.data.url, shrunk }; else fail(r.data.error);
        }
        report();
      }
    };
    await Promise.all([worker(), worker()]);
    setBusy(false); reload();
  };
  const choose = (e) => { const files = [...e.target.files]; e.target.value = ''; send(files); };
  const drop = (e) => { e.preventDefault(); setOver(false); send([...e.dataTransfer.files]); };
  const copy = async (text, what = 'Link copied.') => { try { await navigator.clipboard.writeText(text); setMessage(what); } catch { setMessage('Copying is blocked here. Download the CSV instead.'); } };
  const remove = async (name) => { if (!window.confirm('Delete this image? Pages using it will show a gap.')) return; const r = await api('/api/admin/media?name=' + encodeURIComponent(name), undefined, 'DELETE'); setMessage(r.ok ? 'Deleted.' : r.data.error); reload(); };

  const grouped = groupByProduct(batch.done);
  const chosen = (data?.files || []).filter((f) => picked.includes(f.name)).map((f) => ({ file: f.name, url: f.url }));
  const finished = batch.done.length + batch.failed.length;

  return (
    <>
      <Title actions={<label className="s-btn a-file">Upload images<input type="file" accept={TYPES.join(',')} multiple disabled={busy} onChange={choose} /></label>}>Media</Title>
      <label className={'a-drop' + (over ? ' a-over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <input type="file" accept={TYPES.join(',')} multiple disabled={busy} onChange={choose} />
        <b>Choose or drop many photos at once</b>
        <span>JPG, PNG, WebP or AVIF. Photos over 4 MB are saved as smaller JPEGs. Best shape is 4:5.</span>
        <span>To make a product sheet, name files like <b>orbit-1.jpg</b>, <b>orbit-2.jpg</b> (product web name, then number; 1 is the main photo).</span>
      </label>
      <p className="s-error" role="status">{message}</p>

      {batch.total > 0 && (
        <section className="a-card">
          <h2>This upload</h2>
          <progress className="a-progress" max={batch.total} value={finished}>{finished} of {batch.total}</progress>
          <p role="status">{busy ? `Uploading… ${finished} of ${batch.total}. Keep this page open.` : `${batch.done.length} uploaded, ${batch.failed.length} failed.`}</p>
          {batch.failed.length > 0 && <><ul className="a-problems">{batch.failed.map((f) => <li key={f.file}>{f.file}: {f.why}</li>)}</ul>{!busy && <p className="s-sub">To retry, choose only the failed files again.</p>}</>}
          {batch.done.length > 0 && !busy && (
            <>
              <div className="a-actions">
                <button type="button" className="s-btn" onClick={() => saveCsv('brhma-image-links.csv', linksCsv(batch.done))}>Download links CSV</button>
                <button type="button" className="s-btn s-ghost" onClick={() => copy(batch.done.map((f) => f.url).join('\n'), 'All links copied, one per line.')}>Copy all links</button>
                <button type="button" className="s-btn s-ghost" onClick={() => copy(batch.done.map((f) => f.url).join(' | '), 'Copied for one spreadsheet cell.')}>Copy for one CSV cell</button>
                {grouped.rows.length > 0 && <button type="button" className="s-btn s-ghost" onClick={() => saveCsv('brhma-product-photos.csv', productImagesCsv(grouped.rows))}>Product photos CSV ({grouped.rows.length})</button>}
              </div>
              {grouped.rows.length > 0 && <p className="s-sub">The product photos CSV can be uploaded in Products → Bulk upload / edit. It <b>replaces</b> the photos of: {grouped.rows.map((g) => `${g.slug} (${g.count})`).join(', ')}. Include every photo each product should keep.</p>}
              <ul className="a-links">{batch.done.map((f) => <li key={f.url}><img src={f.url} alt="" loading="lazy" /><span><b>{f.file}</b>{f.shrunk && <small> made smaller</small>}<code>{f.url}</code></span><button type="button" className="s-link" aria-label={'Copy link for ' + f.file} onClick={() => copy(f.url)}>Copy</button></li>)}</ul>
            </>
          )}
        </section>
      )}

      <h2>All uploads</h2>
      <Status loading={loading} error={error} />
      {data?.files.length > 0 && (
        <div className="a-actions">
          <button type="button" className="s-btn s-ghost" onClick={() => setPicked(picked.length === data.files.length ? [] : data.files.map((f) => f.name))}>{picked.length === data.files.length ? 'Select none' : 'Select all'}</button>
          <button type="button" className="s-btn s-ghost" disabled={!chosen.length} onClick={() => copy(chosen.map((f) => f.url).join('\n'), `${chosen.length} links copied.`)}>Copy selected links</button>
          <button type="button" className="s-btn s-ghost" disabled={!chosen.length} onClick={() => saveCsv('brhma-image-links.csv', linksCsv(chosen))}>Links CSV ({chosen.length})</button>
        </div>
      )}
      <ul className="a-media">
        {data?.files.map((f) => <li key={f.name}><img src={f.url} alt={f.name} loading="lazy" /><p title={f.name}>{f.name}</p><label className="a-check"><input type="checkbox" checked={picked.includes(f.name)} onChange={(e) => setPicked(e.target.checked ? [...picked, f.name] : picked.filter((x) => x !== f.name))} /><span>Select</span></label><button type="button" className="s-link" onClick={() => copy(f.url)}>Copy link</button><button type="button" className="s-link" onClick={() => remove(f.name)}>Delete</button></li>)}
      </ul>
      {data?.files.length >= 1000 && <p className="s-sub">Showing the newest 1,000 uploads.</p>}
      {data && !data.files.length && <p className="a-empty">No uploads yet. The starter product photos are in the project’s public folder.</p>}
    </>
  );
}
