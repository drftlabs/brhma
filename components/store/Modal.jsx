'use client';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const stack = [];
export const CloseIcon = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" /></svg>;

/** Pop-up with Esc, outside click, scroll lock and focus handling. Only the top one reacts to Esc. */
export default function Modal({ label, onClose, children, className = '', side = false }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const me = {};
    stack.push(me);
    const before = document.activeElement;
    document.documentElement.classList.add('s-lock');
    box.current?.focus({ preventScroll: true });
    const key = (e) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') close.current();
      if (e.key === 'Tab') {
        const f = [...box.current.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea')].filter((n) => n.offsetParent !== null);
        if (!f.length) return;
        const first = f[0]; const last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      stack.splice(stack.indexOf(me), 1);
      if (!stack.length) document.documentElement.classList.remove('s-lock');
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div className={'s-shade' + (side ? ' s-shade-side' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget) close.current(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={(side ? 's-drawer ' : 's-dialog ') + className}>{children}</div>
    </div>,
    document.body,
  );
}
