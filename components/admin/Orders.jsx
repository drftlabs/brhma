'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useData, Status, Title, Table, Badge } from './ui';
import { rupees, when } from '@/lib/format';

const FILTERS = ['', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'pending_payment', 'all'];

export default function Orders() {
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => { setQ(text); setPage(0); }, 350); return () => clearTimeout(t); }, [text]);
  const { data, error, loading } = useData(`/api/admin/orders?status=${status}&q=${encodeURIComponent(q)}&page=${page}`);
  return (
    <>
      <Title>Orders</Title>
      <div className="a-filters">
        <input aria-label="Search orders" placeholder="Search order, name, email or phone" value={text} onChange={(e) => setText(e.target.value)} />
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
          {FILTERS.map((f) => <option key={f} value={f}>{f === '' ? 'Confirmed orders' : f === 'all' ? 'Everything' : f.replace(/_/g, ' ')}</option>)}
        </select>
      </div>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <Table rows={data.rows} empty="No orders match." columns={[
            { k: 'order_number', label: 'Order', render: (r) => <><Link href={'/admin/orders/' + r.id} prefetch={false}><b>{r.order_number}</b></Link>{r.flag && <span className="a-badge a-bad">stock short</span>}</> },
            { k: 'created_at', label: 'Placed', render: (r) => when(r.created_at) },
            { k: 'name', label: 'Customer', render: (r) => `${r.name}, ${r.city}` },
            { k: 'items', label: 'Pieces' },
            { k: 'total', label: 'Total', render: (r) => rupees(r.total) },
            { k: 'payment', label: 'Payment', render: (r) => r.payment },
            { k: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
          ]} />
          <div className="a-pager">
            <button type="button" className="s-btn s-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
            <span>{data.count} orders</span>
            <button type="button" className="s-btn s-ghost" disabled={(page + 1) * data.pageSize >= data.count} onClick={() => setPage(page + 1)}>Older</button>
          </div>
        </>
      )}
    </>
  );
}
