'use client';
import { useState } from 'react';
import { uploadImage } from './ui';

/** Ordered image links with upload, move and remove. single = one image only. */
export default function ImageList({ label, help, value, onChange, single }) {
  const list = single ? (value ? [value] : []) : value || [];
  const [message, setMessage] = useState('');
  const [text, setText] = useState('');
  const set = (next) => onChange(single ? next[next.length - 1] || '' : next);
  const upload = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    const added = [];
    for (const f of files) { setMessage('Uploading…'); const r = await uploadImage(f); if (!r.ok) { setMessage(r.data.error + ' (Uploading needs the Media permission.)'); break; } added.push(r.data.url); setMessage(''); }
    if (added.length) set([...list, ...added]);
  };
  const move = (i, by) => { const next = [...list]; const [x] = next.splice(i, 1); next.splice(i + by, 0, x); set(next); };
  return (
    <div className="s-field a-field">
      <span>{label}</span>
      <ul className="a-imgs">
        {list.map((url, i) => (
          <li key={url + i}><img src={url} alt={`${label} ${i + 1}`} />
            <div>{!single && <><button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)}>←</button><button type="button" aria-label="Move later" disabled={i === list.length - 1} onClick={() => move(i, 1)}>→</button></>}<button type="button" aria-label="Remove image" onClick={() => set(list.filter((_, n) => n !== i))}>✕</button></div>
          </li>
        ))}
      </ul>
      <div className="s-inline">
        <input className="a-keepcase" aria-label={label + ' link'} placeholder="Paste a link (https:// or /products/…)" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="button" className="s-btn s-ghost" disabled={!text.trim()} onClick={() => { set([...list, text.trim()]); setText(''); }}>Add</button>
        <label className="s-btn s-ghost a-file">Upload<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={!single} onChange={upload} /></label>
      </div>
      {(message || help) && <small>{message || help}</small>}
    </div>
  );
}
