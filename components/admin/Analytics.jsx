'use client';
import { useState } from 'react';
import { useData, Status, Title, Stat, Bars, RangePicker } from './ui';
import { RANGES } from '@/lib/stats';

export default function Analytics() {
  const [range, setRange] = useState('7d');
  const { data, error, loading } = useData('/api/admin/stats?view=analytics&range=' + range);
  const s = data?.stats;
  return (
    <>
      <Title>Analytics</Title>
      <RangePicker ranges={RANGES} value={range} onChange={setRange} />
      <Status loading={loading} error={error} />
      {s && (
        <div className={loading ? 'a-stale' : ''}>
          {data.capped && <p className="s-error">Very busy range: only the first 50,000 events are counted.</p>}
          <div className="a-stats">
            <Stat label="Visitors" value={s.visitors} />
            <Stat label="Visits" value={s.visits} />
            <Stat label="Page views" value={s.views} />
            <Stat label="Purchase rate" value={s.conversion + '%'} note="Orders ÷ visits" />
            <Stat label="Time per visit" value={s.seconds >= 60 ? `${Math.floor(s.seconds / 60)}m ${s.seconds % 60}s` : s.seconds + 's'} />
          </div>
          <h2>From visit to order</h2>
          <Bars rows={s.funnel} />
          {s.days.length > 1 && <><h2>Page views by day</h2><Bars rows={s.days} /></>}
          <div className="a-cols">
            <section><h2>Top pages</h2><Bars rows={s.pages} /></section>
            <section><h2>Where visits come from</h2><Bars rows={s.referrers} /></section>
            <section><h2>Campaigns (utm_source)</h2><Bars rows={s.campaigns} empty="No tagged links were used." /></section>
            <section><h2>Devices</h2><Bars rows={s.devices} /></section>
            <section><h2>Places (approximate)</h2><Bars rows={s.places} empty="Location appears once the site runs on Vercel." /></section>
          </div>
          <p className="s-sub">First-party counts. Ad blockers and private browsing can make visits look lower than they are.</p>
        </div>
      )}
    </>
  );
}
