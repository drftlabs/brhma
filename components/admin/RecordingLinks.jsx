'use client';
import { useState } from 'react';
import { duration } from '@/lib/visitors';
import { when } from '@/lib/format';

/** Clarity has no documented link to one recording, so this opens the Recordings page and copies the visitor id to paste into Clarity's filter. */
export function WatchLink({ v, compact = false }) {
  const [note, setNote] = useState('');
  const c = v.clarity;
  if (c.expired) return <small>Recording expired</small>;
  const copy = async (what) => {
    try { await navigator.clipboard.writeText(what); setNote('Copied. Paste it into Clarity: Recordings > Filters > Custom ID.'); } catch { setNote('Copy this: ' + what); }
  };
  return (
    <span className="a-watch">
      <a href={c.url} target="_blank" rel="noopener noreferrer" onClick={() => copy(c.filterValue)}>Watch recording</a>
      {!compact && <> <button type="button" className="s-link" onClick={() => copy(c.filterValue)}>Copy visitor id</button></>}
      {note && <small role="status"> {note}</small>}
    </span>
  );
}

/** The visitor's journey, for the order page and abandoned checkouts. */
export function VisitorTimeline({ v }) {
  if (!v) return <p className="s-sub">No visitor record for this one (older than the Visitors feature, or the shopper blocked tracking).</p>;
  const t = v.timeline;
  return (
    <div className="a-card" data-testid="visitor-timeline">
      <h3>{v.name ? `${v.label}: ${v.name}` : v.label}</h3>
      <p className="s-row"><span>First seen</span><span>{when(t.firstSeen)}</span></p>
      <p className="s-row"><span>Landing page</span><span>{t.landing || '—'}</span></p>
      <p className="s-row"><span>Time on site before first add to bag</span><span>{duration(t.secondsToFirstBag)}</span></p>
      <p className="s-row"><span>Opened checkout to placed order</span><span>{duration(t.secondsCheckoutToOrder)}</span></p>
      <p className="s-row"><span>Last action</span><span>{t.lastAction}</span></p>
      {v.orders.length > 1 && <p className="s-sub">Returning customer: {v.orders.length} orders from this visitor.</p>}
      <p><WatchLink v={v} /></p>
      <p className="s-sub">{v.clarity.help}</p>
    </div>
  );
}
