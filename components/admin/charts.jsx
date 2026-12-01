'use client';
// Small SVG charts for the dashboard. One axis each, a tooltip on every chart, and the same numbers in the sales table.
import { useEffect, useRef, useState } from 'react';

export const SERIES = { prepaid: '#2a78d6', cod: '#eb6834', now: '#141416', before: '#8a877f' };

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const seen = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return [ref, width];
}
function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 8, 10].map((m) => m * p).find((m) => m >= v);
}
const short = (v) => (v >= 1e7 ? +(v / 1e7).toFixed(1) + 'Cr' : v >= 1e5 ? +(v / 1e5).toFixed(1) + 'L' : v >= 1000 ? +(v / 1000).toFixed(1) + 'k' : String(v));
const H = 220; const LEFT = 44; const TOP = 10; const BOTTOM = 24;

function Frame({ rows, max, step, children, tip, label }) {
  const [ref, width] = useWidth();
  const [at, setAt] = useState(null);
  const plot = Math.max(1, width - LEFT - 8);
  const y = (v) => TOP + (H - TOP - BOTTOM) * (1 - v / max);
  const x = (i) => LEFT + (plot / rows.length) * (i + 0.5);
  const every = Math.max(1, Math.ceil(rows.length / Math.max(1, Math.floor(plot / 74))));
  const pick = (e) => { const box = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - box.left - LEFT) / plot) * rows.length); setAt(Math.max(0, Math.min(rows.length - 1, i))); };
  const keys = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setAt((i) => Math.max(0, Math.min(rows.length - 1, (i ?? -1) + (e.key === 'ArrowRight' ? 1 : -1)))); }
    if (e.key === 'Escape') setAt(null);
  };
  return (
    <div ref={ref} className="a-chart">
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label={label + '. Use the left and right arrow keys to read values. The sales table below has the same numbers.'} tabIndex={0}
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }} onKeyDown={keys} onBlur={() => setAt(null)}>
          {[0, 1, 2, 3, 4].filter((n) => Number.isInteger((max / 4) * n) || max > 8).map((n) => <g key={n}><line x1={LEFT} x2={width - 8} y1={y((max / 4) * n)} y2={y((max / 4) * n)} className="a-gridline" /><text x={LEFT - 6} y={y((max / 4) * n) + 4} textAnchor="end">{short((max / 4) * n)}</text></g>)}
          {rows.map((r, i) => (i % every === 0 ? <text key={r.key} x={Math.min(width - 30, Math.max(LEFT + 20, x(i)))} y={H - 6} textAnchor="middle">{step(r)}</text> : null))}
          {at !== null && rows[at] && <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} className="a-cross" />}
          {children({ x, y, at, slot: plot / rows.length })}
        </svg>
      )}
      {at !== null && rows[at] && <div className="a-tip" style={x(at) > width / 2 ? { right: width - x(at) + 8 } : { left: x(at) + 8 }}>{tip(rows[at], at)}</div>}
    </div>
  );
}
const Key = ({ colour, dashed }) => <i className={'a-key' + (dashed ? ' a-dashed' : '')} style={{ color: colour }} />;
export const Legend = ({ items }) => <p className="a-legend">{items.map(([label, colour, dashed]) => <span key={label}><Key colour={colour} dashed={dashed} />{label}</span>)}</p>;

/** This period as a solid line; the comparison, lined up point by point, as a dashed grey line. */
export function TrendChart({ rows, before, field, name, format, labelOf, shortOf }) {
  const earlier = (i) => before?.[i]?.[field];
  const max = niceMax(Math.max(0, ...rows.map((r) => r[field]), ...(before || []).slice(0, rows.length).map((r) => r[field])));
  if (!rows.length) return <p className="a-empty">No time in this selection.</p>;
  const path = (list, x, y) => list.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('');
  return (
    <>
      {before && <Legend items={[['This period', SERIES.now], ['Comparison', SERIES.before, true]]} />}
      <Frame rows={rows} max={max} step={(r) => shortOf(r.key)} label={`${name} over time`}
        tip={(r, i) => <><p>{labelOf(r.key)}</p><p><Key colour={SERIES.now} /><b>{format(r[field])}</b></p>{before?.[i] && <p><Key colour={SERIES.before} dashed /><b>{format(earlier(i))}</b> <small>{labelOf(before[i].key)}</small></p>}</>}>
        {({ x, y, at }) => (
          <>
            {before && <path d={path(before.slice(0, rows.length).map((r) => r[field]), x, y)} fill="none" stroke={SERIES.before} strokeWidth="2" strokeDasharray="5 4" />}
            <path d={path(rows.map((r) => r[field]), x, y)} fill="none" stroke={SERIES.now} strokeWidth="2" strokeLinejoin="round" />
            {(rows.length === 1 ? [0] : at === null ? [] : [at]).map((i) => <circle key={i} cx={x(i)} cy={y(rows[i][field])} r="4.5" fill={SERIES.now} stroke="#fbfaf6" strokeWidth="2" />)}
          </>
        )}
      </Frame>
    </>
  );
}

const bar = (x, y, w, h, round) => { const r = round ? Math.min(4, w / 2, h) : 0; return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };

/** Prepaid and COD orders stacked for each hour, day, week or month. */
export function PaymentColumns({ rows, labelOf, shortOf }) {
  const max = niceMax(Math.max(0, ...rows.map((r) => r.prepaid + r.cod)));
  if (!rows.some((r) => r.prepaid + r.cod)) return <p className="a-empty">No orders in this selection.</p>;
  return (
    <>
      <Legend items={[['Prepaid', SERIES.prepaid], ['COD', SERIES.cod]]} />
      <Frame rows={rows} max={max} step={(r) => shortOf(r.key)} label="Prepaid and COD orders over time"
        tip={(r) => <><p>{labelOf(r.key)}</p><p><Key colour={SERIES.prepaid} />Prepaid <b>{r.prepaid}</b></p><p><Key colour={SERIES.cod} />COD <b>{r.cod}</b></p></>}>
        {({ x, y, slot }) => rows.map((r, i) => {
          const w = Math.max(1, Math.min(24, slot - 2)); const left = x(i) - w / 2;
          const low = y(0) - y(r.prepaid); const high = y(0) - y(r.cod);
          const gap = r.prepaid && r.cod && high > 3 ? 2 : 0;
          return <g key={r.key}>{r.prepaid > 0 && <path d={bar(left, y(r.prepaid), w, low, !r.cod)} fill={SERIES.prepaid} />}{r.cod > 0 && <path d={bar(left, y(r.prepaid + r.cod), w, high - gap, true)} fill={SERIES.cod} />}</g>;
        })}
      </Frame>
    </>
  );
}
export function ShareBar({ parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="a-empty">No orders in this selection.</p>;
  return (
    <>
      <div className="a-share">{parts.filter((p) => p.value).map((p) => <i key={p.label} style={{ flexGrow: p.value, background: p.colour }} title={`${p.label}: ${p.value} orders`} />)}</div>
      <p className="a-legend">{parts.map((p) => <span key={p.label}><Key colour={p.colour} />{p.label}: <b>{p.value}</b> ({Math.round((p.value / total) * 100)}%)</span>)}</p>
    </>
  );
}
