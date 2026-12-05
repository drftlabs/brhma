'use client';
import Link from 'next/link';
import { useData, Status, Title, Table, Badge } from './ui';
import { rupees, when } from '@/lib/format';

export default function CustomerProfile({ id }) {
  const { data, error, loading } = useData('/api/admin/customers/' + id);
  const c = data?.customer;
  return (
    <>
      <Title actions={<Link href="/admin/customers" prefetch={false}>All customers</Link>}>{c?.name || 'Customer'}</Title>
      <Status loading={loading} error={error} />
      {c && (
        <>
          <p>{c.email} · {c.phone}{c.city ? ` · ${[c.city, c.state].filter(Boolean).join(', ')}` : ''}</p>
          <p>
            <span className="a-badge a-mute">{data.stats.orders} order{data.stats.orders === 1 ? '' : 's'}</span>{' '}
            <span className="a-badge a-mute">{rupees(data.stats.spent)} spent</span>{' '}
            {data.stats.cancelled > 0 && <span className="a-badge a-mute">{data.stats.cancelled} cancelled or refunded</span>}{' '}
            {data.stats.repeat > 0 && <span className="a-badge a-bad">{data.stats.repeat} repeat order{data.stats.repeat === 1 ? '' : 's'}</span>}
          </p>
          {c.notes && <p className="s-sub">Notes: {c.notes}</p>}
          {data.addresses.length > 0 && (
            <>
              <h3>Addresses used</h3>
              <ul>{data.addresses.map((a, i) => <li key={i}>{[a.address, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</li>)}</ul>
            </>
          )}
          <h3>Orders</h3>
          <Table rows={data.orders} empty="No orders yet." columns={[
            { k: 'order_number', label: 'Order', render: (r) => <><Link href={'/admin/orders/' + r.id} prefetch={false}><b>{r.order_number}</b></Link>{r.repeat && <span className="a-badge a-bad">repeat #{r.customer_order_no}</span>}{r.addressFlag && <span className="a-badge a-bad">check address</span>}</> },
            { k: 'created_at', label: 'Placed', render: (r) => when(r.created_at) },
            { k: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
            { k: 'payment_method', label: 'Payment', render: (r) => `${r.payment_method === 'cod' ? 'COD' : 'Online'} · ${r.payment}` },
            { k: 'total', label: 'Total', render: (r) => rupees(r.total) },
            { k: 'city', label: 'City', render: (r) => [r.city, r.pincode].filter(Boolean).join(' ') },
            { k: 'latitude', label: 'Location', render: (r) => (r.latitude != null ? <a href={`https://www.google.com/maps/search/?api=1&query=${r.latitude},${r.longitude}`} target="_blank" rel="noopener noreferrer">Map</a> : '') },
          ]} />
        </>
      )}
    </>
  );
}
