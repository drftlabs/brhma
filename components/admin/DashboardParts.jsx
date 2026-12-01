'use client';
import { useState } from 'react';
import { saveCsv } from './ui';
import { toCsv } from '@/lib/csv';
import { bucketLabel } from '@/lib/ranges';
import { pct } from '@/lib/dashboard';
import { rupees } from '@/lib/format';

/** Change against the comparison. The arrow and words carry the meaning; colour only repeats it. */
export function Delta({ now, before, format = (v) => v, upIsGood = true, points }) {
  if (before === undefined || before === null) return null;
  if (now === before) return <small>No change from {format(before)}</small>;
  const up = now > before;
  const size = points ? `${Math.round(Math.abs(now - before) * 10) / 10} points` : before ? `${Math.round((Math.abs(now - before) / before) * 1000) / 10}%` : '';
  return <small><span className={up === upIsGood ? 'a-good' : 'a-bad'}>{up ? '▲' : '▼'} {size || 'new'}</span> was {format(before)}</small>;
}
export function Tile({ label, value, before, format = (v) => v, note, ...rest }) {
  return <div className="a-stat"><p>{label}</p><b>{value === null ? '–' : format(value)}</b>{value !== null && <Delta now={value} before={before} format={format} {...rest} />}{note && <small>{note}</small>}</div>;
}

const count = (v) => Number(v).toLocaleString('en-IN');
const STEPS = [['visits', 'Visits'], ['carts', 'Added to bag'], ['checkouts', 'Reached checkout'], ['recheckouts', 'Came back to checkout'], ['orders', 'Orders']];
export function Funnel({ now, before }) {
  if (!now) return <p className="a-empty">Visit tracking totals are not available yet.</p>;
  const top = Math.max(1, ...STEPS.map(([k]) => now[k]));
  // Re-checkout is a side step, so orders are compared with checkouts.
  const from = { carts: ['visits', 'of visits'], checkouts: ['carts', 'of bag adds'], recheckouts: ['checkouts', 'of checkouts'], orders: ['checkouts', 'of checkouts'] };
  const row = (k, label, width, className = '') => (
    <li key={k} className={className}>
      <div><span>{label}</span><b>{count(now[k])}</b></div>
      <span className="a-track"><i style={{ width: width + '%' }} /></span>
      <p>
        {from[k] && <span>{pct(now[k], now[from[k][0]])}% {from[k][1]}{(k === 'checkouts' || k === 'orders') && ` · ${pct(now[k], now.visits)}% of visits`}</span>}
        {(k === 'prepaid' || k === 'cod') && <span>{pct(now[k], now.orders)}% of orders</span>}
        {before && <Delta now={now[k]} before={before[k]} format={count} />}
      </p>
    </li>
  );
  return (
    <ol className="a-funnel">
      {STEPS.map(([k, l]) => row(k, l, (now[k] / top) * 100, k === 'recheckouts' ? 'a-side-step' : ''))}
      {/* These two bars show the share of orders. */}
      {row('prepaid', 'Prepaid orders', pct(now.prepaid, now.orders), 'a-split a-pre')}
      {row('cod', 'COD orders', pct(now.cod, now.orders), 'a-split a-cod')}
    </ol>
  );
}

const money = (k, label) => ({ k, label, render: (r) => rupees(r[k]), raw: (r) => r[k] });
const col = (k, label, render) => ({ k, label, render });
const GROUP = [col('orders', 'Orders'), col('units', 'Pieces'), col('prepaid', 'Prepaid'), col('cod', 'COD'), money('revenue', 'Sales')];
const TRAFFIC = [col('visits', 'Visits'), col('carts', 'Added to bag'), col('checkouts', 'Checkout'), col('orders', 'Orders'), col('conversion', 'Orders ÷ visits', (r) => r.conversion + '%'), money('revenue', 'Sales')];

/** The same sales, laid out in the different ways people ask for them. Each can be downloaded. */
export function SalesViews({ data }) {
  const [view, setView] = useState('time');
  const [all, setAll] = useState(false);
  const b = data.breakdowns;
  const time = data.current.series.map((r) => ({ ...r, name: bucketLabel(r.key, data.bucket), average: r.orders ? Math.round(r.revenue / r.orders) : 0 }));
  const views = {
    time: ['Date and time', time, [col('name', { hour: 'Hour', day: 'Day', week: 'Week', month: 'Month' }[data.bucket]), col('orders', 'Orders'), col('units', 'Pieces'), money('revenue', 'Sales'), money('average', 'Average order'), col('prepaid', 'Prepaid'), money('prepaidValue', 'Prepaid sales'), col('cod', 'COD'), money('codValue', 'COD sales'), money('discounts', 'Discounts'), col('cancelled', 'Cancelled'), ...(data.trafficReady ? [col('visits', 'Visits'), col('carts', 'Added to bag'), col('checkouts', 'Checkout')] : [])]],
    products: ['Products', b.products, [col('name', 'Product'), col('units', 'Pieces'), money('revenue', 'Value before discounts')]],
    sizes: ['Sizes', b.sizes, [col('name', 'Size'), col('units', 'Pieces'), money('revenue', 'Value before discounts')]],
    states: ['States', b.states, [col('name', 'State'), ...GROUP]],
    cities: ['Cities', b.cities, [col('name', 'City'), ...GROUP]],
    hours: ['Hour of day', b.hour.map((r) => ({ ...r, name: `${String(r.name).padStart(2, '0')}:00–${String(r.name).padStart(2, '0')}:59` })), [col('name', 'Hour (IST)'), col('orders', 'Orders'), money('revenue', 'Sales')]],
    weekdays: ['Weekday', b.day, [col('name', 'Weekday'), col('orders', 'Orders'), money('revenue', 'Sales')]],
    sources: ['Traffic sources', b.sources, [col('name', 'Source'), ...TRAFFIC]],
    devices: ['Devices', b.devices, [col('name', 'Device'), ...TRAFFIC]],
    codes: ['Discount codes', b.codes, [col('name', 'Code'), col('orders', 'Orders'), money('discount', 'Discount given'), money('revenue', 'Sales')]],
    statuses: ['Order status', b.statuses.map(([name, orders]) => ({ name: name === 'pending_payment' ? 'payment not finished' : name, orders })), [col('name', 'Status'), col('orders', 'Orders')]],
  };
  const [title, rows, columns] = views[view];
  // In the time table, newest first and without empty rows unless asked for.
  let shown = rows;
  if (view === 'time') shown = [...rows].reverse().filter((r) => all || r.orders || r.cancelled || r.visits);
  if (view === 'hours') shown = rows.filter((r) => all || r.orders);
  const download = () => saveCsv(`brhma-${view}.csv`, toCsv(columns.map((c) => [c.k, c.label]), rows.map((r) => Object.fromEntries(columns.map((c) => [c.k, c.raw ? c.raw(r) : r[c.k]])))));
  return (
    <section>
      <h2>Sales in different formats</h2>
      <div className="a-filters">
        <select aria-label="Sales format" value={view} onChange={(e) => { setView(e.target.value); setAll(false); }}>{Object.entries(views).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <button type="button" className="s-btn s-ghost" disabled={!rows.length} onClick={download}>Download CSV</button>
        {(view === 'time' || view === 'hours') && <label className="a-check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /><span>Show empty rows</span></label>}
      </div>
      {shown.length ? (
        // A compact table that scrolls sideways, so long reports stay readable on a phone.
        <div className="a-scroll a-datawrap" tabIndex={0} role="region" aria-label={title + ' table'}>
          <table className="a-grid a-data">
            <thead><tr>{columns.map((c) => <th key={c.k} scope="col">{c.label}</th>)}</tr></thead>
            <tbody>{shown.map((r) => <tr key={r.key || r.name}>{columns.map((c, n) => { const Cell = n ? 'td' : 'th'; return <Cell key={c.k} scope={n ? undefined : 'row'}>{c.render ? c.render(r) : r[c.k]}</Cell>; })}</tr>)}</tbody>
          </table>
        </div>
      ) : <p className="a-empty">No {title.toLowerCase()} data in this selection.</p>}
    </section>
  );
}
