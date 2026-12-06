'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/components/store/client';
import Modal, { CloseIcon } from '@/components/store/Modal';

export { api };

/** Loads one admin endpoint and gives back a reload function. */
export function useData(url) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    api(url).then((r) => { if (live) setState(r.ok ? { data: r.data, error: '', loading: false } : { data: null, error: r.data.error, loading: false }); });
    return () => { live = false; };
  }, [url, n]);
  return { ...state, reload: useCallback(() => setN((x) => x + 1), []) };
}

export const Status = ({ loading, error }) => (error ? <p className="s-error" role="alert">{error}</p> : loading ? <p className="s-sub">Loading…</p> : null);
export const Title = ({ children, actions }) => <div className="a-title"><h1>{children}</h1><div>{actions}</div></div>;
const TONE = { paid: 'good', delivered: 'good', resolved: 'good', processing: 'warn', shipped: 'warn', new: 'warn', in_progress: 'warn', cancelled: 'bad', refunded: 'bad', rto: 'bad', refused: 'bad', risky: 'bad', normal: 'good', pending_payment: 'mute' };
export const Badge = ({ value }) => <span className={'a-badge a-' + (TONE[value] || 'mute')}>{String(value || '').replace(/_/g, ' ')}</span>;

/** A table on wide screens, stacked cards on phones. columns: [{k, label, render}] */
export function Table({ columns, rows, keyOf = (r) => r.id, empty = 'Nothing here yet.' }) {
  if (!rows?.length) return <p className="a-empty">{empty}</p>;
  return (
    <table className="a-table">
      <thead><tr>{columns.map((c) => <th key={c.k} scope="col">{c.label}</th>)}</tr></thead>
      <tbody>
        {rows.map((r) => <tr key={keyOf(r)}>{columns.map((c) => <td key={c.k} data-label={c.label}><div>{c.render ? c.render(r) : r[c.k]}</div></td>)}</tr>)}
      </tbody>
    </table>
  );
}

export function Dialog({ title, onClose, children, wide }) {
  return (
    <Modal label={title} onClose={onClose} className={wide ? 's-wide' : ''}>
      <header className="s-head"><h2>{title}</h2><button type="button" className="s-x" aria-label="Close" onClick={onClose}><CloseIcon /></button></header>
      <div className="s-body">{children}</div>
    </Modal>
  );
}
export const Check = ({ label, checked, onChange }) => <label className="a-check"><input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>;
export const Input = ({ label, help, as: As = 'input', ...props }) => (
  <label className="s-field a-field"><span>{label}</span><As {...props} />{help && <small>{help}</small>}</label>
);
export const Stat = ({ label, value, note }) => <div className="a-stat"><p>{label}</p><b>{value}</b>{note && <small>{note}</small>}</div>;

/** One-series horizontal bars with the value printed on every row, so it reads without hover or colour. */
export function Bars({ rows, format = (v) => v, empty = 'No data in this range.' }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length || rows.every((r) => !r[1])) return <p className="a-empty">{empty}</p>;
  return (
    <ul className="a-bars">
      {rows.map(([label, value]) => <li key={label} title={`${label}: ${format(value)}`}><span className="a-barlabel">{label}</span><span className="a-track"><i style={{ width: (value / max) * 100 + '%' }} /></span><b>{format(value)}</b></li>)}
    </ul>
  );
}
export const RangePicker = ({ ranges, value, onChange }) => (
  <div className="s-tabs" role="group" aria-label="Date range">{ranges.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}</div>
);
const UPLOAD_LIMIT = 4 * 1024 * 1024;
/** Photos over 4 MB are made smaller in the browser (JPEG, longest side 2400 px or less). */
export async function fitImage(file) {
  if (file.size <= UPLOAD_LIMIT) return { file, shrunk: false };
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return { file, shrunk: false };
  for (const [side, quality] of [[2400, 0.9], [2000, 0.85], [1600, 0.82]]) {
    const scale = Math.min(1, side / Math.max(img.width, img.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (blob && blob.size <= UPLOAD_LIMIT) return { file: new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }), shrunk: true };
  }
  return { file, shrunk: false };
}
export async function uploadImage(original) {
  const { file } = await fitImage(original);
  const body = new FormData();
  body.append('file', file);
  try {
    const res = await fetch('/api/admin/media', { method: 'POST', body });
    const data = await res.json().catch(() => ({ error: 'Upload failed. Try a smaller image.' }));
    return { ok: res.ok, data };
  } catch { return { ok: false, data: { error: 'No connection.' } }; }
}

/** Saves text made in the browser as a CSV file. */
export function saveCsv(name, csv) {
  saveBlob(name, new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
}
function saveBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
/** Downloads a file from an admin address and returns an error message instead of opening an error page. */
export async function downloadFile(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return (await res.json().catch(() => ({}))).error || 'Download failed.';
    const name = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] || 'download.csv';
    saveBlob(name, await res.blob());
    return '';
  } catch { return 'No connection.'; }
}
/** Reads a chosen CSV file. Excel's plain "CSV" breaks ₹ and Hindi, so only UTF-8 is accepted. */
export async function readCsvFile(file) {
  if (file.size > 1200000) throw new Error('The file is too large. Split it into smaller files.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
  catch { throw new Error('This file is not UTF-8. In Excel choose “Save as” and then “CSV UTF-8”.'); }
}
