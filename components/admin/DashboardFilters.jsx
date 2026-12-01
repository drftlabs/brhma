'use client';
import { useState } from 'react';
import { PRESETS, COMPARES, BUCKETS, localDay } from '@/lib/ranges';

export const START = { preset: 'today', fromDate: '', fromTime: '', toDate: '', toTime: '', compare: 'previous', compareFrom: '', bucket: '', hourFrom: '0', hourTo: '23', days: '' };
const WEEK = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['7', 'Sun']];
const hourName = (h) => `${h % 12 || 12}${h < 12 ? ' am' : ' pm'}`;
export const toQuery = (f) => new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '')).toString();

const Pick = ({ label, value, onChange, options }) => <label>{label}<select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>;

/** Dates are only sent once they are complete, so half-filled choices never load. */
export default function Filters({ value, onApply }) {
  const [draft, setDraft] = useState(value);
  const set = (patch) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    const waiting = (next.preset === 'custom' && !(next.fromDate && next.toDate)) || (next.compare === 'custom' && !next.compareFrom);
    // Typed dates and times wait for the button; menus apply at once.
    const typed = ['fromDate', 'fromTime', 'toDate', 'toTime', 'compareFrom'].some((k) => k in patch);
    if (!waiting && !typed) onApply(next);
  };
  const ready = !(draft.preset === 'custom' && !(draft.fromDate && draft.toDate)) && !(draft.compare === 'custom' && !draft.compareFrom);
  const pending = toQuery(draft) !== toQuery(value);
  const chosen = draft.days ? draft.days.split(',') : [];
  const toggle = (d) => { const next = chosen.includes(d) ? chosen.filter((x) => x !== d) : [...chosen, d].sort(); set({ days: next.length === 7 ? '' : next.join(',') }); };
  const today = localDay(Date.now());
  const extra = draft.hourFrom !== '0' || draft.hourTo !== '23' || draft.days;
  return (
    <form className="a-filterbox" onSubmit={(e) => { e.preventDefault(); if (ready) onApply(draft); }}>
      <div className="a-frow">
        <Pick label="Period" value={draft.preset} options={PRESETS} onChange={(v) => set({ preset: v, ...(v === 'custom' && !draft.fromDate ? { fromDate: today, toDate: today } : {}) })} />
        <Pick label="Compare with" value={draft.compare} options={COMPARES} onChange={(v) => set({ compare: v })} />
        <Pick label="Group by" value={draft.bucket} options={[['', 'Automatic'], ...BUCKETS]} onChange={(v) => set({ bucket: v })} />
      </div>
      {draft.preset === 'custom' && (
        <div className="a-frow">
          <label>From date<input type="date" value={draft.fromDate} max={today} onChange={(e) => set({ fromDate: e.target.value })} /></label>
          <label>From time<input type="time" value={draft.fromTime} onChange={(e) => set({ fromTime: e.target.value })} /></label>
          <label>To date<input type="date" value={draft.toDate} min={draft.fromDate || undefined} onChange={(e) => set({ toDate: e.target.value })} /></label>
          <label>To time<input type="time" value={draft.toTime} onChange={(e) => set({ toTime: e.target.value })} /></label>
        </div>
      )}
      {draft.compare === 'custom' && <div className="a-frow"><label>Compare from date<input type="date" value={draft.compareFrom} max={today} onChange={(e) => set({ compareFrom: e.target.value })} /></label><p className="s-sub">The comparison covers the same length of time, starting on this date.</p></div>}
      <details>
        <summary>Time of day and weekdays{extra ? ' (filtered)' : ''}</summary>
        <div className="a-frow">
          <Pick label="From hour" value={draft.hourFrom} options={Array.from({ length: 24 }, (_, h) => [String(h), hourName(h)])} onChange={(v) => set({ hourFrom: v })} />
          <Pick label="Up to the end of hour" value={draft.hourTo} options={Array.from({ length: 24 }, (_, h) => [String(h), `${hourName(h)} – ${h}:59`])} onChange={(v) => set({ hourTo: v })} />
        </div>
        <div className="a-days" role="group" aria-label="Weekdays">{WEEK.map(([d, l]) => <button key={d} type="button" aria-pressed={!chosen.length || chosen.includes(d)} onClick={() => (chosen.length ? toggle(d) : set({ days: d }))}>{l}</button>)}{draft.days && <button type="button" className="s-link" onClick={() => set({ days: '' })}>All days</button>}</div>
        <p className="s-sub">With all days on, tap one day to see only that day, then add more. An hour range like 10 pm to 2 am works too. When you filter weekdays, compare with “Same days last week” so the same weekdays are on both sides.</p>
      </details>
      {(pending || draft.preset === 'custom' || draft.compare === 'custom') && <div className="a-actions"><button type="submit" className="s-btn" disabled={!ready || !pending}>Apply dates</button></div>}
    </form>
  );
}
