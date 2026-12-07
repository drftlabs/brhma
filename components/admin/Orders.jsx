'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useData, Status, Title, Table, Badge, downloadFile } from './ui';
import { rupees, when } from '@/lib/format';

const FILTERS = ['', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'rto', 'refused', 'pending_payment', 'all'];

export default function Orders() {
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => { const t = setTimeout(() => { setQ(text); setPage(0); }, 350); return () => clearTimeout(t); }, [text]);
  const [method, setMethod] = useState('');
  const [edited, setEdited] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [risky, setRisky] = useState(false);
  const alerts = useData('/api/admin/notifications');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const filters = new URLSearchParams({ status, q, method, from, to, ...(edited ? { edited: '1' } : {}), ...(repeat ? { repeat: '1' } : {}), ...(risky ? { risky: '1' } : {}) }).toString();
  const { data, error, loading } = useData(`/api/admin/orders?${filters}&page=${page}`);
  const filter = (set) => (e) => { set(e.target.value); setPage(0); setNote(''); };
  const exportCsv = async (layout) => { setBusy(layout); setNote(''); setNote(await downloadFile(`/api/admin/orders/export?${filters}&layout=${layout}`)); setBusy(''); };
  return (
    <>
      <Title>Orders</Title>
      <div className="a-filters">
        <input aria-label="Search orders" placeholder="Search order, name, email or phone" value={text} onChange={(e) => setText(e.target.value)} />
        <select aria-label="Status" value={status} onChange={filter(setStatus)}>
          {FILTERS.map((f) => <option key={f} value={f}>{f === '' ? 'Confirmed orders' : f === 'all' ? 'Everything' : f.replace(/_/g, ' ')}</option>)}
        </select>
        <select aria-label="Payment method" value={method} onChange={filter(setMethod)}><option value="">Prepaid and COD</option><option value="online">Prepaid only</option><option value="cod">COD only</option></select>
      </div>
      {alerts.data?.editedOrders > 0 && (
        <div className="a-alert" role="status">
          <b>{alerts.data.editedOrders} order{alerts.data.editedOrders > 1 ? 's' : ''} edited by the customer</b> since you last looked: {alerts.data.latest.map((e, i) => <span key={e.id}>{i ? ', ' : ' '}<Link href={'/admin/orders/' + e.id} prefetch={false}>{e.order_number}</Link></span>)}. Open each to see what changed before you pack it.
        </div>
      )}
      <div className="a-filters a-dates">
        <label><input type="checkbox" checked={risky} onChange={(e) => { setRisky(e.target.checked); setPage(0); }} /> Risky orders (to call and check)</label>
        <label><input type="checkbox" checked={repeat} onChange={(e) => { setRepeat(e.target.checked); setPage(0); }} /> Repeat orders only</label>
        <label><input type="checkbox" checked={edited} onChange={(e) => { setEdited(e.target.checked); setPage(0); }} /> Edited by customer only</label>
        <label>From<input type="date" value={from} max={to || undefined} onChange={filter(setFrom)} /></label>
        <label>To<input type="date" value={to} min={from || undefined} onChange={filter(setTo)} /></label>
        {(from || to) && <button type="button" className="s-link" onClick={() => { setFrom(''); setTo(''); setPage(0); }}>Clear dates</button>}
      </div>
      <div className="a-actions">
        <button type="button" className="s-btn s-ghost" disabled={Boolean(busy)} onClick={() => exportCsv('orders')}>{busy === 'orders' ? 'Preparing…' : 'Export orders CSV'}</button>
        <button type="button" className="s-btn s-ghost" disabled={Boolean(busy)} onClick={() => exportCsv('items')}>{busy === 'items' ? 'Preparing…' : 'Export items CSV'}</button>
      </div>
      <p className="s-sub">The export has every order that matches the filters above, not just this page. It holds customer details, so share it with care.</p>
      <p className="s-error" role="status">{note}</p>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <Table rows={data.rows} empty="No orders match." columns={[
            { k: 'order_number', label: 'Order', render: (r) => <><Link href={'/admin/orders/' + r.id} prefetch={false}><b>{r.order_number}</b></Link>{r.flag && <span className="a-badge a-bad">stock short</span>}{r.repeat && <span className="a-badge a-bad">repeat order #{r.customer_order_no}, call to check</span>}{r.addressFlag && <span className="a-badge a-bad">check address</span>}{r.edited && <span className="a-badge a-bad">edited by customer</span>}</> },
            { k: 'created_at', label: 'Placed', render: (r) => when(r.created_at) },
            { k: 'name', label: 'Customer', render: (r) => `${r.name}, ${r.city}` },
            { k: 'items', label: 'Pieces' },
            { k: 'total', label: 'Total', render: (r) => rupees(r.total) },
            { k: 'payment', label: 'Payment', render: (r) => r.payment },
            { k: 'risk', label: 'Risk', render: (r) => (r.risk ? <><Badge value={r.risk} />{r.riskOld && <div><small>earlier rules</small></div>}{r.token === 'paid' && <div><small>Token paid</small></div>}{r.token === 'unpaid' && <div><small>Token required, not paid</small></div>}{r.token === 'none' && r.risk === 'risky' && <div><small>Token not needed</small></div>}{r.refundDue && <div><span className="a-badge a-bad">token refund due</span></div>}</> : <small>Not checked</small>) },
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
