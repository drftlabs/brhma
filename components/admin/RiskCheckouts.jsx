'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, useData, Status, Title, Table } from './ui';
import { WatchLink } from './RecordingLinks';
import { rupees, when } from '@/lib/format';

const REASONS = [['repeat', 'Repeat order'], ['failure', 'Past RTO or refusal'], ['landmark', 'Weak landmark'], ['far', 'Far from PIN'], ['fast', 'Fast fill'], ['night', 'Late night'], ['sizes', 'Several sizes'], ['junk', 'Junk name or email'], ['ip', 'Many orders, one network'], ['sameaddr', 'Same address, other phone'], ['softflags', 'Address notices'], ['always_token', 'Marked always-token']];
const Pct = ({ v }) => (v === null || v === undefined ? '–' : v + '%');

function Report({ report }) {
  const card = (title, r) => (
    <section className="a-card">
      <h3>{title}</h3>
      <p><b>{r.orders}</b> orders</p>
      <p>Chose prepaid: <b><Pct v={r.prepaidPct} /></b></p>
      <p>Paid the token: <b><Pct v={r.tokenPaidPct} /></b></p>
      <p>Delivered: <b><Pct v={r.deliveredPct} /></b></p>
      <p>RTO or refused: <b><Pct v={r.rtoPct} /></b> <small>(of {r.outcomesKnown} orders with a known outcome)</small></p>
    </section>
  );
  return <div className="a-report" data-testid="risk-report">{card('Normal orders', report.normal)}{card('Risky orders', report.risky)}</div>;
}

export default function RiskCheckouts() {
  const [f, setF] = useState({ state: '', reason: '', outcome: '', from: '', to: '', q: '' });
  const [page, setPage] = useState(0);
  const [note, setNote] = useState('');
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page: String(page) }).toString();
  const { data, error, loading } = useData('/api/admin/risk?' + qs);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  const exportCsv = async () => {
    setNote('Preparing…');
    const params = new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), format: 'csv' });
    const r = await fetch('/api/admin/risk?' + params, { credentials: 'same-origin' });
    if (!r.ok) { setNote('The export failed.'); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'risky-checkouts.csv'; a.click(); setNote('');
  };
  return (
    <>
      <Title>Risky checkouts</Title>
      <p className="s-sub">Every checkout where the cash on delivery advance was shown, whether or not it was paid. In Shadow mode, checkouts that would have been asked are listed too. Customers never see these reasons.</p>
      <Status loading={loading} error={error} />
      {data && <Report report={data.report} />}
      <div className="a-filters a-dates">
        <input aria-label="Search" placeholder="Search name, phone or order number" value={f.q} onChange={set('q')} />
        <label>Token<select value={f.state} onChange={set('state')}><option value="">All</option>{data && Object.entries(data.states).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Reason<select value={f.reason} onChange={set('reason')}><option value="">All</option>{REASONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Outcome<select value={f.outcome} onChange={set('outcome')}><option value="">All</option>{data && Object.entries(data.outcomes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>From<input type="date" value={f.from} max={f.to || undefined} onChange={set('from')} /></label>
        <label>To<input type="date" value={f.to} min={f.from || undefined} onChange={set('to')} /></label>
      </div>
      <div className="a-actions"><button type="button" className="s-btn s-ghost" onClick={exportCsv}>Export CSV</button> <span role="status">{note}</span></div>
      {data && (
        <>
          <Table rows={data.rows} empty="No checkouts match." columns={[
            { k: 'at', label: 'Time (India)', render: (r) => when(r.at) },
            { k: 'name', label: 'Customer', render: (r) => r.name || r.visitor?.label || 'Unknown' },
            { k: 'phone', label: 'Phone', render: (r) => (r.phone ? <a className="a-nw" href={'tel:+91' + r.phone}>+91 {r.phone}</a> : '') },
            { k: 'order_number', label: 'Order', render: (r) => (r.order_id ? <Link className="a-nw" href={'/admin/orders/' + r.order_id} prefetch={false}>{r.order_number}</Link> : '') },
            { k: 'reasons', label: 'Reasons', render: (r) => <ul className="a-reasons">{r.reasons.map((x, i) => <li key={i}><small>{x.text}</small></li>)}</ul> },
            { k: 'score', label: 'Score' },
            { k: 'stateText', label: 'Token', render: (r) => <>{r.stateText}{r.refundDue && <div><span className="a-badge a-bad">Token refund due</span></div>}</> },
            { k: 'total', label: 'Total', render: (r) => (r.total != null ? <span className="a-nw">{rupees(r.total)}</span> : '') },
            { k: 'outcomeText', label: 'Outcome', render: (r) => <span className="a-nw">{r.outcomeText}</span> },
            { k: 'rec', label: 'Recording', render: (r) => (r.visitor ? <WatchLink v={r.visitor} compact /> : <small>None</small>) },
          ]} />
          <div className="a-pager">
            <button type="button" className="s-btn s-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
            <span>{data.total} checkouts</span>
            <button type="button" className="s-btn s-ghost" disabled={(page + 1) * data.size >= data.total} onClick={() => setPage(page + 1)}>Older</button>
          </div>
        </>
      )}
    </>
  );
}
