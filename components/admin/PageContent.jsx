'use client';
import { useEffect, useState } from 'react';
import { api, useData, Status, Title, Input, Check } from './ui';
import ImageList from './ImageList';
import { PAGE_SECTIONS, PAGE_NAMES, fieldsOf } from '@/lib/page-content';

const LINKS = { home: '/', story: '/about' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function Field({ field, value, onChange }) {
  const { label, type, help } = field;
  let control;
  if (type === 'toggle') control = <Check label={label} checked={value} onChange={onChange} />;
  else if (type === 'image') control = <ImageList single label={label} help={help} value={value} onChange={onChange} />;
  else if (type === 'images') control = <ImageList label={label} help={help} value={value} onChange={onChange} />;
  else if (type === 'colour') control = <Input label={label} type="color" value={value} onChange={(e) => onChange(e.target.value)} />;
  else if (type === 'area') control = <Input label={label} as="textarea" rows={value.length > 90 ? 4 : 2} value={value} maxLength={2000} onChange={(e) => onChange(e.target.value)} />;
  else control = <Input label={label} value={value} maxLength={2000} onChange={(e) => onChange(e.target.value)} />;
  return (
    <div className="a-contentfield">
      {control}
      {!same(value, field.original) && <button type="button" className="s-link" aria-label={'Use the original for ' + label} onClick={() => onChange(field.original)}>Use original</button>}
    </div>
  );
}

function Editor({ page, hidden, onDirty }) {
  const { data, error, loading } = useData('/api/admin/content?page=' + page);
  const [saved, setSaved] = useState(null);
  const [values, setValues] = useState(null);
  const [message, setMessage] = useState({ text: '', bad: false });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { setSaved(data.values); setValues(data.values); } }, [data]);
  const changed = values ? fieldsOf(page).filter((f) => !same(values[f.key], saved[f.key])).length : 0;
  useEffect(() => { onDirty(page, changed > 0); }, [page, changed, onDirty]);

  const save = async () => {
    setBusy(true); setMessage({ text: 'Saving…', bad: false });
    const r = await api('/api/admin/content', { page, values }, 'PUT');
    setBusy(false);
    if (!r.ok) { setMessage({ text: r.data.error, bad: true }); return; }
    setSaved(r.data.values); setValues(r.data.values);
    setMessage({ text: 'Saved. The page can take about a minute to show it. Refresh to check.', bad: false });
  };
  const set = (key) => (v) => { setValues((all) => ({ ...all, [key]: v })); setMessage({ text: '', bad: false }); };

  if (!values) return <div hidden={hidden}><Status loading={loading} error={error} /></div>;
  return (
    <div hidden={hidden}>
      {PAGE_SECTIONS[page].map((section, i) => (
        <details key={section.title} className="a-card a-content" open={i === 0 || undefined}>
          <summary>{section.title}</summary>
          {section.note && <p className="s-sub">{section.note}</p>}
          {section.fields.map((f) => <Field key={f.key} field={f} value={values[f.key]} onChange={set(f.key)} />)}
        </details>
      ))}
      <div className="a-sticky">
        <button type="button" className="s-btn" disabled={busy || !changed} onClick={save}>{busy ? 'Saving…' : `Save ${PAGE_NAMES[page]}`}</button>
        {changed > 0 && !busy && <button type="button" className="s-btn s-ghost" onClick={() => { setValues(saved); setMessage({ text: '', bad: false }); }}>Discard changes</button>}
        <a className="s-link" href={LINKS[page]} target="_blank" rel="noreferrer">View page</a>
        <span role="status" className={message.bad ? 's-error' : 's-sub'}>{message.text || (changed ? `${changed} unsaved ${changed === 1 ? 'change' : 'changes'}` : '')}</span>
      </div>
    </div>
  );
}

export default function PageContent() {
  const [page, setPage] = useState('home');
  const [opened, setOpened] = useState(['home']);
  const [dirty, setDirty] = useState({});
  const [onDirty] = useState(() => (name, value) => setDirty((d) => (Boolean(d[name]) === value ? d : { ...d, [name]: value })));
  const unsaved = Object.values(dirty).some(Boolean);
  // Warns before the tab is closed or reloaded with unsaved changes.
  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  const show = (name) => { setPage(name); setOpened((list) => (list.includes(name) ? list : [...list, name])); };

  return (
    <>
      <Title>Home &amp; story pages</Title>
      <p className="s-sub">Change the words and photos, then save. Leave a text box empty to leave that line blank. To hide or reorder home sections, use Home sections. Save before opening another admin menu.</p>
      <div className="s-tabs" role="group" aria-label="Page">
        {Object.entries(PAGE_NAMES).map(([k, label]) => <button key={k} type="button" aria-pressed={page === k} onClick={() => show(k)}>{label}{dirty[k] ? ' •' : ''}</button>)}
      </div>
      {opened.map((name) => <Editor key={name} page={name} hidden={page !== name} onDirty={onDirty} />)}
    </>
  );
}
