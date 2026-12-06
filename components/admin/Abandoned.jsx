'use client';
import { useState } from 'react';
import { api, useData, Status, Title, Table } from './ui';
import { rupees, when } from '@/lib/format';
import { WatchLink, VisitorTimeline } from './RecordingLinks';

export default function Abandoned() {
  const { data, error, loading, reload } = useData('/api/admin/abandoned');
  const [message, setMessage] = useState('');
  const remind = async (r) => { setMessage('Sending…'); const res = await api('/api/admin/abandoned', { sessionId: r.session_id }); setMessage(res.ok ? 'Reminder sent.' : res.data.error); reload(); };
  const remove = async (r) => { if (!window.confirm('Remove this record?')) return; await api('/api/admin/abandoned?id=' + encodeURIComponent(r.session_id), undefined, 'DELETE'); reload(); };
  return (
    <>
      <Title>Abandoned checkouts</Title>
      <p className="s-sub">People who entered contact details and did not finish within 30 minutes. Each can get one email reminder. Only send marketing messages to people who agreed to receive them.</p>
      <p className="s-error" role="status">{message}</p>
      <Status loading={loading} error={error} />
      {data && <Table rows={data.rows} keyOf={(r) => r.session_id} columns={[
        { k: 'updated_at', label: 'Last seen', render: (r) => when(r.updated_at) },
        { k: 'who', label: 'Shopper', render: (r) => <>{r.name || 'No name'}<br />{r.email}{r.phone && <><br /><a href={'tel:+91' + r.phone}>+91 {r.phone}</a></>}</> },
        { k: 'cart', label: 'Bag', render: (r) => r.cart.map((i, n) => <div key={n}>{i.name}, size {i.size} × {i.qty}</div>) },
        { k: 'value', label: 'Value', render: (r) => rupees(r.value) },
        { k: 'risk', label: 'Risk', render: (r) => (r.risk?.verdict ? <>
          <span className={'a-badge a-' + (r.risk.verdict === 'risky' ? 'bad' : 'good')}>{r.risk.verdict === 'risky' ? 'Risky' : 'Normal'}</span> <small>{r.risk.score}</small>
          {r.risk.verdict === 'risky' && <div><small>{r.risk.token_shown ? 'Token asked, not paid' : r.risk.mode === 'shadow' ? 'Shadow mode, no token asked' : 'Token not shown yet'}</small></div>}
          {(r.risk.reasons || []).length > 0 && <ul className="a-reasons">{r.risk.reasons.map((x, i) => <li key={i}><small>{x.text}</small></li>)}</ul>}
          {!r.risk.address_known && <small>Checked on contact details only</small>}</> : <small>Not checked</small>) },
        { k: 'rec', label: 'Why did they leave?', render: (r) => (r.visitor ? <><WatchLink v={r.visitor} compact /><br /><small>{r.visitor.label}, last action: {r.visitor.lastActionText}</small></> : <small>No visitor record</small>) },
        { k: 'act', label: 'Action', render: (r) => <>
          {r.wa_reminder_sent_at ? <small>WhatsApp reminder {when(r.wa_reminder_sent_at)}{r.recovery_code ? ` (${r.recovery_code})` : ''}<br /></small> : r.whatsapp_optin && r.phone ? <small>Agreed to a WhatsApp reminder<br /></small> : null}
          {r.reminder_sent_at ? <small>Reminded {when(r.reminder_sent_at)}</small> : r.email && <button type="button" className="s-link" onClick={() => remind(r)}>Email reminder</button>}{' '}
          <button type="button" className="s-link" onClick={() => remove(r)}>Remove</button>
        </> },
      ]} />}
    </>
  );
}
