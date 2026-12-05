'use client';
// The shop part of the menu: Hoodies, T-shirts and Cargos, each opening to its five elements.
import { Fragment, useState } from 'react';

const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minHeight: '50px', boxSizing: 'border-box', padding: 0, border: 0, borderTop: '1px solid #CFCBC2', background: 'none', color: 'inherit', fontFamily: 'inherit', fontSize: '12px', fontWeight: 500, letterSpacing: '.28em', textTransform: 'uppercase', textAlign: 'left', cursor: 'pointer' };
const sub = { display: 'flex', alignItems: 'center', minHeight: '44px', padding: '0 0 0 16px', fontSize: '12px', fontWeight: 400, letterSpacing: '.18em', textTransform: 'uppercase', color: '#4A4945' };
export const MENU_GROUPS = [['hoodie', 'Hoodies'], ['tee', 'T-shirts'], ['jogger', 'Cargos']];

export default function MenuShop({ D, current }) {
  const here = D.find((x) => x.k === current)?.kind;
  const [open, setOpen] = useState(here || null);
  return (
    <>
      {MENU_GROUPS.map(([kind, label]) => {
        const list = D.filter((x) => x.kind === kind);
        if (!list.length) return null;
        const on = open === kind;
        return (
          <Fragment key={kind}>
            <button type="button" aria-expanded={on} aria-controls={'menu-' + kind} onClick={() => setOpen(on ? null : kind)} style={row}>
              <span>{label}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', transition: 'transform .2s', transform: on ? 'rotate(180deg)' : 'none' }}><path d="M6 9.500 12 15.500l6-6" /></svg>
            </button>
            {on && (
              <div id={'menu-' + kind}>
                {list.map((x) => <a key={x.k} href={'/products/' + x.k} style={sub} aria-current={x.k === current ? 'page' : undefined}>{x.short} · {x.el}</a>)}
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}
