'use client';
import { useState } from 'react';
import { api, useData, Status, Title, Table, Dialog, Check, Input } from './ui';
import ImageList from './ImageList';

const toLocal = (iso) => { if (!iso) return ''; const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

function Field({ f, value, set, lookups }) {
  const common = { label: f.label, help: f.help };
  const options = typeof f.options === 'function' ? f.options(lookups) : f.options;
  if (f.type === 'custom') return f.render(value, set, lookups);
  if (f.type === 'bool') return <Check label={f.label} checked={value} onChange={set} />;
  if (f.type === 'image') return <ImageList single label={f.label} help={f.help} value={value} onChange={set} />;
  if (f.type === 'images') return <ImageList label={f.label} help={f.help} value={value} onChange={set} />;
  if (f.type === 'longtext') return <Input {...common} as="textarea" rows={f.rows || 4} value={value ?? ''} onChange={(e) => set(e.target.value)} />;
  if (f.type === 'lines') return <Input {...common} as="textarea" rows={f.rows || 4} value={Array.isArray(value) ? value.join('\n') : value ?? ''} onChange={(e) => set(e.target.value.split('\n'))} />;
  if (f.type === 'select') return <Input {...common} as="select" value={value ?? ''} onChange={(e) => set(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Input>;
  if (f.type === 'many') {
    return <fieldset className="a-many"><legend>{f.label}</legend>{options.length ? options.map(([v, l]) => <Check key={v} label={l} checked={(value || []).includes(v)} onChange={(on) => set(on ? [...(value || []), v] : (value || []).filter((x) => x !== v))} />) : <small>None created yet.</small>}</fieldset>;
  }
  if (f.type === 'date') return <Input {...common} type="datetime-local" value={toLocal(value)} onChange={(e) => set(e.target.value ? new Date(e.target.value).toISOString() : '')} />;
  const type = f.type === 'int' ? 'number' : f.type === 'colour' ? 'color' : 'text';
  return <Input {...common} type={type} min={type === 'number' ? 0 : undefined} inputMode={type === 'number' ? 'numeric' : undefined} required={f.required} value={value ?? (type === 'color' ? '#141416' : '')} onChange={(e) => set(e.target.value)} />;
}

/** One list + editor for every simple section. */
export default function CrudPage({ table, title, noun, intro, columns, fields, blank = {}, lookups: needed = [], canCreate = true, canDelete = true, tools, nameOf = (r) => r.name || r.code || r.title }) {
  const { data, error, loading, reload } = useData('/api/admin/crud/' + table);
  const [lookups, setLookups] = useState({});
  const [edit, setEdit] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');

  const open = async (row) => {
    setMessage(''); setEdit({ ...row });
    if (needed.length) {
      const results = await Promise.all(needed.map((t) => api('/api/admin/crud/' + t)));
      setLookups(Object.fromEntries(needed.map((t, i) => [t, results[i].ok ? results[i].data.rows : []])));
    }
  };
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    const body = { id: edit.id };
    for (const f of fields) if (edit[f.k] !== undefined && !(f.createOnly && edit.id)) body[f.k] = edit[f.k];
    const r = await api('/api/admin/crud/' + table, body, edit.id ? 'PATCH' : 'POST');
    setBusy(false);
    if (!r.ok) { setMessage(r.data.error); return; }
    setEdit(null); reload();
  };
  const remove = async () => {
    if (!window.confirm('Delete this? This cannot be undone.')) return;
    const r = await api(`/api/admin/crud/${table}?id=${edit.id}`, undefined, 'DELETE');
    if (!r.ok) { setMessage(r.data.error); return; }
    setEdit(null); reload();
  };
  const rows = (data?.rows || []).filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <Title actions={<>{tools?.(reload)}{canCreate && <button type="button" className="s-btn" onClick={() => open(blank)}>Add {noun}</button>}</>}>{title}</Title>
      {intro && <p className="s-sub">{intro}</p>}
      {(data?.rows.length || 0) > 8 && <div className="a-filters"><input aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      <Status loading={loading} error={error} />
      {data && <Table rows={rows} columns={[...columns, { k: '_edit', label: '', render: (r) => <button type="button" className="s-link" aria-label={'Edit ' + (nameOf(r) || '')} onClick={() => open(r)}>Edit</button> }]} />}
      {edit && (
        <Dialog wide title={edit.id ? 'Edit ' + noun : 'Add ' + noun} onClose={() => setEdit(null)}>
          <form className="s-form" onSubmit={save}>
            {fields.filter((f) => !(f.createOnly && edit.id)).map((f) => <Field key={f.k} f={f} value={edit[f.k]} set={(v) => setEdit((x) => ({ ...x, [f.k]: v }))} lookups={lookups} />)}
            <p className="s-error" role="alert">{message}</p>
            <div className="a-actions">
              <button type="submit" className="s-btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
              {edit.id && canDelete && <button type="button" className="s-btn s-ghost" onClick={remove}>Delete</button>}
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
