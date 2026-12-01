'use client';
import { useState } from 'react';
import { api, useData, Status, Title, Table, Dialog, Input } from './ui';
import { when } from '@/lib/format';

export default function LegalPages() {
  const { data, error, loading, reload } = useData('/api/admin/pages');
  const [edit, setEdit] = useState(null);
  const [message, setMessage] = useState('');
  const save = async (body) => {
    const r = await api('/api/admin/pages', { slug: edit.slug, title: edit.title, body }, 'PUT');
    if (!r.ok) { setMessage(r.data.error); return; }
    setEdit(null); reload();
  };
  return (
    <>
      <Title>Legal pages</Title>
      <p className="s-sub">The built-in text is a draft. Fill the business details in Settings and have a lawyer check every page. Names in {'{{curly brackets}}'} are filled from Settings. Use “## ” for a heading and “- ” for a bullet.</p>
      <Status loading={loading} error={error} />
      {data && <Table rows={data.pages} keyOf={(r) => r.slug} columns={[
        { k: 'title', label: 'Page' }, { k: 'body', label: 'Text', render: (r) => (r.body ? `Your version${r.updated_at ? ', ' + when(r.updated_at) : ''}` : 'Built-in') },
        { k: 'x', label: '', render: (r) => <><button type="button" className="s-link" onClick={() => { setMessage(''); setEdit({ ...r, body: r.body || r.defaultBody }); }}>Edit</button> <a href={'/policies/' + r.slug} target="_blank" rel="noopener">View</a></> },
      ]} />}
      {edit && (
        <Dialog wide title={edit.title} onClose={() => setEdit(null)}>
          <Input label="Title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
          <Input label="Text" as="textarea" rows={18} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} />
          <p className="s-error">{message}</p>
          <div className="a-actions">
            <button type="button" className="s-btn" onClick={() => save(edit.body)}>Save</button>
            <button type="button" className="s-btn s-ghost" onClick={() => { if (window.confirm('Go back to the built-in text? Your changes to this page are removed.')) save(''); }}>Reset to built-in</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
