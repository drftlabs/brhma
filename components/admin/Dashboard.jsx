'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useData, Status, Title, Stat, Bars, RangePicker, Table, Badge } from './ui';
import { RANGES } from '@/lib/stats';
import { rupees, when } from '@/lib/format';

const change = (now, before) => (before ? `${now >= before ? '▲' : '▼'} ${Math.abs(Math.round(((now - before) / before) * 100))}% vs previous` : 'No earlier sales to compare');

export default function Dashboard() {
  const [range, setRange] = useState('today');
  const { data, error, loading, reload } = useData('/api/admin/stats?view=dashboard&range=' + range);
  const s = data?.stats;
  return (
    <>
      <Title actions={<button type="button" className="s-link" onClick={reload}>Refresh</button>}>Dashboard</Title>
      <RangePicker ranges={RANGES} value={range} onChange={setRange} />
      <Status loading={loading} error={error} />
      {data && (
        <div className={loading ? 'a-stale' : ''}>
          <div className="a-stats">
            <Stat label="Sales" value={rupees(s.revenue)} note={change(s.revenue, data.previous.revenue)} />
            <Stat label="Orders" value={s.orders} note={change(s.orders, data.previous.orders)} />
            <Stat label="Average order" value={rupees(s.average)} />
            <Stat label="Pieces sold" value={s.units} />
            <Stat label="Money received" value={rupees(s.collected)} note="On orders placed in this range" />
            <Stat label="Prepaid / COD" value={`${s.prepaid} / ${s.cod}`} note={`${s.cancelled} cancelled, ${s.refunded} refunded`} />
          </div>
          <h2>Needs attention now</h2>
          <div className="a-stats">
            <Stat label="To ship" value={data.toShip} />
            <Stat label="COD still to collect" value={rupees(data.codToCollect)} />
            <Stat label="New messages" value={data.newMessages} />
            <Stat label="Abandoned checkouts" value={data.abandoned} note="In this range" />
          </div>
          {range !== 'today' && range !== 'yesterday' && <><h2>Sales by day</h2><Bars rows={data.days} format={rupees} /></>}
          <div className="a-cols">
            <section><h2>Best sellers</h2><Bars rows={s.topProducts.map((p) => [p.name, p.units])} format={(v) => v + ' sold'} /></section>
            <section><h2>Sizes sold</h2><Bars rows={s.sizes} /></section>
          </div>
          <h2>Recent orders</h2>
          <Table rows={data.recent} columns={[
            { k: 'order_number', label: 'Order', render: (r) => <Link href={'/admin/orders/' + r.id} prefetch={false}>{r.order_number}</Link> }, { k: 'name', label: 'Customer' },
            { k: 'total', label: 'Total', render: (r) => rupees(r.total) }, { k: 'payment', label: 'Payment' }, { k: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> }, { k: 'created_at', label: 'Placed', render: (r) => when(r.created_at) },
          ]} />
          <h2>Low stock ({data.lowCount})</h2>
          <Table rows={data.low} keyOf={(r) => r.name + r.size} empty="No sizes are running low." columns={[{ k: 'name', label: 'Product' }, { k: 'size', label: 'Size' }, { k: 'left', label: 'Left', render: (r) => (r.left ? r.left : <Badge value="cancelled" />) }]} />
        </div>
      )}
    </>
  );
}
