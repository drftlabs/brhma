'use client';
import { useState } from 'react';
import { api, useData, Status, Title, uploadImage } from './ui';

export default function Media() {
  const { data, error, loading, reload } = useData('/api/admin/media');
  const [message, setMessage] = useState('');
  const upload = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    for (const [i, f] of files.entries()) {
      setMessage(`Uploading ${i + 1} of ${files.length}…`);
      const r = await uploadImage(f);
      if (!r.ok) { setMessage(`${f.name}: ${r.data.error}`); reload(); return; }
    }
    setMessage('Uploaded.'); reload();
  };
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); setMessage('Link copied.'); } catch { setMessage(url); } };
  const remove = async (name) => { if (!window.confirm('Delete this image? Pages using it will show a gap.')) return; const r = await api('/api/admin/media?name=' + encodeURIComponent(name), undefined, 'DELETE'); setMessage(r.ok ? 'Deleted.' : r.data.error); reload(); };
  return (
    <>
      <Title actions={<label className="s-btn a-file">Upload images<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={upload} /></label>}>Media</Title>
      <p className="s-sub">JPG, PNG, WebP or AVIF, up to 4 MB each. Product photos look best at 4:5.</p>
      <p className="s-error" role="status">{message}</p>
      <Status loading={loading} error={error} />
      <ul className="a-media">
        {data?.files.map((f) => <li key={f.name}><img src={f.url} alt={f.name} loading="lazy" /><p>{f.name}</p><button type="button" className="s-link" onClick={() => copy(f.url)}>Copy link</button><button type="button" className="s-link" onClick={() => remove(f.name)}>Delete</button></li>)}
      </ul>
      {data && !data.files.length && <p className="a-empty">No uploads yet. The starter product photos are in the project’s public folder.</p>}
    </>
  );
}
