'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useData, Status, Title, Stat, Bars, RangePicker, Table, Badge, downloadFile } from './ui';
import Filters, { START, toQuery } from './DashboardFilters';
import { Tile, Funnel, SalesViews } from './DashboardParts';
import { TrendChart, PaymentColumns, ShareBar, SERIES } from './charts';
import { bucketLabel } from '@/lib/ranges';
import { pct } from '@/lib/dashboard';
import { rupees, when } from '@/lib/format';

const num = (v) => Number(v).toLocaleString('en-IN');
const percent = (v) => v + '%';
const duration = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const hours = (h) => (h === null ? '–' : h >= 48 ? `${Math.round(h / 24)} days` : `${h} hours`);
const METRICS = [['revenue', 'Sales', rupees], ['orders', 'Orders', num], ['units', 'Pieces', num], ['visits', 'Visits', num]];

function Clock() {
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  return <p className="a-clock">{now ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).format(now) + ' IST' : ' '}</p>;
}
const shortOf = (bucket) => (key) => {
  const full = bucketLabel(key, bucket);
  return bucket === 'hour' ? full.split(', ')[1] : full.replace('Week of ', '');
};

export function DashboardView({ data, loading, canOrders }) {
  const [metric, setMetric] = useState('revenue');
  const [note, setNote] = useState('');
  const c = data.current; const p = data.previous;
  const s = c.summary; const ps = p?.summary;
  const t = c.traffic; const pt = p?.traffic;
  const metrics = METRICS.filter(([k]) => data.trafficReady || k !== 'visits');
  const [key, name, format] = metrics.find(([k]) => k === metric) || metrics[0];
  const labelOf = (k) => bucketLabel(k, data.bucket);
  const conversion = (x, tr) => (tr ? pct(x.sales.orders, tr.visits) : null);
  return (
    <div className={loading ? 'a-stale' : ''}>
      <p className="a-period"><b>{c.label}</b>{data.running && ' (so far)'}{p && <span> compared with {p.label}</span>}{data.filterNote && <><br /><b>{data.filterNote}</b></>}</p>
      {!data.trafficReady && <p className="a-alert">Visits and the funnel need one more database file: run <b>supabase/migrations/007_admin_tools.sql</b> in Supabase.</p>}
      {data.capped && <p className="a-alert">This selection is very large, so some totals are incomplete. Choose a shorter period.</p>}

      <div className="a-stats">
        <Tile label="Sales" value={s.sales.revenue} before={ps?.sales.revenue} format={rupees} />
        <Tile label="Orders" value={s.sales.orders} before={ps?.sales.orders} format={num} />
        <Tile label="Average order" value={s.sales.average} before={ps?.sales.average} format={rupees} />
        <Tile label="Pieces sold" value={s.sales.units} before={ps?.sales.units} format={num} note={`${s.sales.unitsPerOrder} per order`} />
        <Tile label="Visits" value={t ? t.visits : null} before={pt?.visits} format={num} />
        <Tile label="Visitors" value={t ? t.visitors : null} before={pt?.visitors} format={num} />
        <Tile label="Orders ÷ visits" value={conversion(s, t)} before={p && pt ? conversion(ps, pt) : undefined} format={percent} points />
        <Tile label="Money received" value={s.money.received} before={ps?.money.received} format={rupees} note="On these orders" />
      </div>

      <h2>{name} over time</h2>
      <RangePicker ranges={metrics.map(([k, l]) => [k, l])} value={key} onChange={setMetric} />
      <TrendChart rows={c.series} before={p?.series} field={key} name={name} format={format} labelOf={labelOf} shortOf={shortOf(data.bucket)} />

      <div className="a-cols">
        <section>
          <h2>Funnel</h2>
          <Funnel now={c.funnel} before={p?.funnel} />
          <p className="s-sub">Bag and checkout count visits that did that step. “Came back to checkout” counts people who opened checkout again at least 2 minutes after the first time in this period. Ad blockers can hide some visits, but never orders.</p>
        </section>
        <section>
          <h2>Prepaid and COD</h2>
          <ShareBar parts={[{ label: 'Prepaid', value: s.payments.prepaidOrders, colour: SERIES.prepaid }, { label: 'COD', value: s.payments.codOrders, colour: SERIES.cod }]} />
          <div className="a-stats">
            <Tile label="Prepaid sales" value={s.payments.prepaidValue} before={ps?.payments.prepaidValue} format={rupees} note={`${s.payments.prepaidOrders} orders, average ${rupees(s.payments.prepaidAverage)}`} />
            <Tile label="COD sales" value={s.payments.codValue} before={ps?.payments.codValue} format={rupees} note={`${s.payments.codOrders} orders, average ${rupees(s.payments.codAverage)}`} />
            <Tile label="Prepaid share" value={s.payments.prepaidShare} before={ps?.payments.prepaidShare} format={percent} points />
            <Stat label="COD type" value={`${s.payments.codPartPaid} / ${s.payments.codFull}`} note="With advance paid / fully on delivery" />
            <Tile label="COD still due" value={s.money.codDue} format={rupees} note="On these orders" />
            <Tile label="COD collected" value={s.money.codCollected} before={ps?.money.codCollected} format={rupees} />
            <Tile label="COD cancel rate" value={s.payments.codCancelRate} before={ps?.payments.codCancelRate} format={percent} points upIsGood={false} />
            <Tile label="Online payments completed" value={s.payments.onlineSuccess} before={ps?.payments.onlineSuccess} format={percent} points note={`${s.payments.unfinished} unfinished (${rupees(s.payments.unfinishedValue)})`} />
          </div>
        </section>
      </div>

      <h2>Prepaid and COD orders over time</h2>
      <PaymentColumns rows={c.series} labelOf={labelOf} shortOf={shortOf(data.bucket)} />

      <h2>Money</h2>
      <div className="a-stats">
        <Tile label="Items value" value={s.sales.itemsValue} before={ps?.sales.itemsValue} format={rupees} />
        <Tile label="Discounts given" value={s.sales.discounts} before={ps?.sales.discounts} format={rupees} upIsGood={false} />
        <Tile label="Shipping charged" value={s.sales.shipping} before={ps?.sales.shipping} format={rupees} />
        <Tile label="COD charges" value={s.sales.codCharges} before={ps?.sales.codCharges} format={rupees} />
        <Tile label="Cancelled orders" value={s.money.cancelledOrders} before={ps?.money.cancelledOrders} format={num} upIsGood={false} note={`${rupees(s.money.cancelledValue)} · ${s.money.cancelRate}% of orders`} />
        <Tile label="Refunded orders" value={s.money.refundedOrders} before={ps?.money.refundedOrders} format={num} upIsGood={false} note={rupees(s.money.refundedValue)} />
      </div>
      <p className="s-sub">Sales are confirmed orders, without cancelled or refunded ones, dated by when they were placed. A later cancellation or refund lowers that earlier period.</p>

      <h2>Customers, bags and delivery</h2>
      <div className="a-stats">
        <Tile label="New customers" value={s.customers.fresh} before={ps?.customers.fresh} format={num} />
        <Tile label="Returning customers" value={s.customers.returning} before={ps?.customers.returning} format={num} note="Ordered more than once" />
        <Stat label="Abandoned bags" value={num(data.abandoned.count)} note={`${rupees(data.abandoned.value)} · contact details captured`} />
        <Stat label="Reminded, then ordered" value={`${data.abandoned.recovered} / ${data.abandoned.reminded}`} />
        <Stat label="Time to ship" value={hours(s.fulfilment.hoursToShip)} note="Average, shipped orders" />
        <Stat label="Shipped to delivered" value={hours(s.fulfilment.hoursToDeliver)} note="Average" />
        <Stat label="Time on site" value={t ? duration(Math.round(t.seconds)) : '–'} note="Average per visit" />
        <Stat label="Page views" value={t ? num(t.views) : '–'} />
      </div>

      <div className="a-cols">
        <section><h2>Best sellers</h2><Bars rows={data.breakdowns.products.slice(0, 8).map((x) => [x.name, x.units])} format={(v) => v + ' sold'} /></section>
        <section><h2>Sizes sold</h2><Bars rows={data.breakdowns.sizes.map((x) => [x.name, x.units])} /></section>
      </div>

      <SalesViews data={data} />

      <h2>Needs attention right now</h2>
      <p className="s-sub">These do not change with the date filters.</p>
      <div className="a-stats">
        <Stat label="To ship" value={data.attention.toShip} />
        <Stat label="COD still to collect" value={rupees(data.attention.codToCollect)} />
        <Stat label="New messages" value={data.attention.newMessages} />
        <Stat label="Low stock sizes" value={data.attention.lowCount} />
      </div>
      <h2>Recent orders</h2>
      <Table rows={data.recent} columns={[
        { k: 'order_number', label: 'Order', render: (r) => <Link href={'/admin/orders/' + r.id} prefetch={false}>{r.order_number}</Link> }, { k: 'name', label: 'Customer' },
        { k: 'total', label: 'Total', render: (r) => rupees(r.total) }, { k: 'payment', label: 'Payment' }, { k: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> }, { k: 'created_at', label: 'Placed', render: (r) => when(r.created_at) },
      ]} />
      {canOrders && <><div className="a-actions"><button type="button" className="s-btn s-ghost" onClick={async () => setNote(await downloadFile(`/api/admin/orders/export?status=all&from=${c.fromDay}&to=${c.toDay}`))}>Export all orders for these dates</button>{data.filterNote && <span className="s-sub">The hour and weekday filter is not applied to this file.</span>}</div><p className="s-error" role="status">{note}</p></>}
      <h2>Low stock ({data.attention.lowCount})</h2>
      <Table rows={data.attention.low} keyOf={(r) => r.name + r.size} empty="No sizes are running low." columns={[{ k: 'name', label: 'Product' }, { k: 'size', label: 'Size' }, { k: 'left', label: 'Left', render: (r) => (r.left ? r.left : <Badge value="cancelled" />) }]} />
    </div>
  );
}

export default function Dashboard({ canOrders }) {
  const [filters, setFilters] = useState(START);
  const { data, error, loading, reload } = useData('/api/admin/stats?view=dashboard&' + toQuery(filters));
  const [updated, setUpdated] = useState('');
  useEffect(() => { if (data && !loading) setUpdated(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }).format(new Date())); }, [data, loading]);
  return (
    <>
      <Title actions={<button type="button" className="s-btn s-ghost" disabled={loading} onClick={reload}>{loading ? 'Loading…' : 'Refresh'}</button>}>Dashboard</Title>
      <Clock />
      {updated && <p className="a-updated">Numbers updated at {updated}. All times are India time.</p>}
      <Filters value={filters} onApply={setFilters} />
      <Status loading={loading && !data} error={error} />
      {data && <DashboardView data={data} loading={loading} canOrders={canOrders} />}
    </>
  );
}
