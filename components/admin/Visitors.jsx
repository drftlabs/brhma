'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useData, Status, Title, Table, downloadFile } from './ui';
import { WatchLink } from './RecordingLinks';
import { duration } from '@/lib/visitors';
import { ACTION_LABELS } from '@/lib/clarity';
import { when } from '@/lib/format';

export default function Visitors() {
  const [text, setText] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => { setQ(text); setPage(0); }, 350); return () => clearTimeout(t); }, [text]);
  const [page, setPage] = useState(0);
  const [f, setF] = useState({ from: '', to: '', ordered: '', action: '', device: '', source: '' });
  const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const filters = new URLSearchParams({ ...f, q }).toString();
  const { data, error, loading } = useData(`/api/admin/visitors?${filters}&page=${page}`);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(0); setNote(''); };
  const exportCsv = async () => { setBusy(true); setNote(await downloadFile(`/api/admin/visitors?${filters}&format=csv`)); setBusy(false); };
  return (
    <>
      <Title>Visitors</Title>
      <p className="s-sub">One row per visitor, newest first. Recordings stay on Microsoft Clarity for about 30 days. Names appear only for visitors who entered them at checkout or placed an order. Showing the last 7 days unless you pick dates.</p>
      <div className="a-filters">
        <input aria-label="Search visitors" placeholder="Search name, visitor number or order number" value={text} onChange={(e) => setText(e.target.value)} />
        <select aria-label="Ordered" value={f.ordered} onChange={set('ordered')}><option value="">Ordered or not</option><option value="yes">Ordered</option><option value="no">Did not order</option></select>
        <select aria-label="Last action" value={f.action} onChange={set('action')}><option value="">Any last action</option>{Object.entries(ACTION_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select aria-label="Device" value={f.device} onChange={set('device')}><option value="">Any device</option><option value="mobile">Mobile</option><option value="desktop">Desktop</option><option value="tablet">Tablet</option></select>
        <input aria-label="Source" placeholder="Source (e.g. instagram, direct)" value={f.source} onChange={set('source')} />
      </div>
      <div className="a-filters a-dates">
        <label>From<input type="date" value={f.from} max={f.to || undefined} onChange={set('from')} /></label>
        <label>To<input type="date" value={f.to} min={f.from || undefined} onChange={set('to')} /></label>
        <button type="button" className="s-btn s-ghost" disabled={busy} onClick={exportCsv}>{busy ? 'Preparing…' : 'Export CSV'}</button>
      </div>
      <p className="s-error" role="status">{note}</p>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <Table rows={data.rows} keyOf={(r) => r.id} empty="No visitors match." columns={[
            { k: 'who', label: 'Visitor', render: (r) => (r.name ? (r.orderId ? <Link href={'/admin/orders/' + r.orderId} prefetch={false}><b>{r.name}</b></Link> : <b>{r.name}</b>) : <b>{r.label}</b>) },
            { k: 'firstSeen', label: 'First seen', render: (r) => when(r.firstSeen) },
            { k: 'lastSeen', label: 'Last seen', render: (r) => when(r.lastSeen) },
            { k: 'landing', label: 'Landing page', render: (r) => r.landing || '—' },
            { k: 'seconds', label: 'Time on site', render: (r) => duration(r.seconds || null) },
            { k: 'pages', label: 'Pages' },
            { k: 'lastActionText', label: 'Last action' },
            { k: 'source', label: 'Source / device', render: (r) => <>{r.source}<br /><small>{r.device}</small></> },
            { k: 'orders', label: 'Orders', render: (r) => (r.orders.length ? r.orders.map((o) => <div key={o.id}><Link href={'/admin/orders/' + o.id} prefetch={false}>{o.number}</Link></div>) : '—') },
            { k: 'rec', label: 'Recording', render: (r) => <WatchLink v={r} compact /> },
          ]} />
          <div className="a-pager">
            <button type="button" className="s-btn s-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
            <span>{data.total} visitors</span>
            <button type="button" className="s-btn s-ghost" disabled={(page + 1) * data.size >= data.total} onClick={() => setPage(page + 1)}>Older</button>
          </div>
          <p className="s-sub">Watch recording opens Clarity and copies the visitor id. In Clarity: Recordings &gt; Filters &gt; Custom ID, then paste. Time on site counts visits of 5 seconds or more.</p>
        </>
      )}
    </>
  );
}
