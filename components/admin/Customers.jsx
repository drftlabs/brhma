'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, useData, Status, Title, Table, Dialog, Input } from './ui';
import { rupees, when } from '@/lib/format';

export default function Customers() {
  const { data, error, loading, reload } = useData('/api/admin/customers');
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const rows = (data?.rows || []).filter((r) => `${r.name} ${r.email} ${r.phone} ${r.city}`.toLowerCase().includes(q.toLowerCase()));
  const save = async () => { const r = await api('/api/admin/customers', { id: edit.id, notes: edit.notes }, 'PATCH'); if (r.ok) { setEdit(null); reload(); } };
  return (
    <>
      <Title actions={<a className="s-btn s-ghost" href="/api/admin/customers?format=csv">Download CSV</a>}>Customers</Title>
      <div className="a-filters"><input aria-label="Search customers" placeholder="Search name, email, phone or city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Status loading={loading} error={error} />
      {data && <Table rows={rows.slice(0, 300)} columns={[
        { k: 'name', label: 'Name', render: (r) => <Link href={'/admin/customers/' + r.id} prefetch={false}><b>{r.name}</b></Link> }, { k: 'email', label: 'Email' }, { k: 'phone', label: 'Phone' }, { k: 'city', label: 'City', render: (r) => [r.city, r.state].filter(Boolean).join(', ') },
        { k: 'orders_count', label: 'Orders' }, { k: 'total_spent', label: 'Spent', render: (r) => rupees(r.total_spent) }, { k: 'last_order_at', label: 'Last order', render: (r) => when(r.last_order_at) },
        { k: 'notes', label: 'Notes', render: (r) => <button type="button" className="s-link" onClick={() => setEdit({ id: r.id, notes: r.notes || '' })}>{r.notes ? r.notes.slice(0, 30) : 'Add'}</button> },
      ]} />}
      {rows.length > 300 && <p className="s-sub">Showing 300. Search to narrow down, or download the CSV for everyone.</p>}
      {edit && <Dialog title="Customer note" onClose={() => setEdit(null)}><Input label="Note" as="textarea" rows={4} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /><button type="button" className="s-btn s-full" onClick={save}>Save</button></Dialog>}
    </>
  );
}
