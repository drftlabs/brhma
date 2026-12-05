'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TABS } from '@/lib/permissions';
import { browserClient } from '@/lib/supabase-browser';

/** Number of orders the customer edited that nobody has opened yet. Checked once a minute, only while the tab is visible. */
function useEditedCount(allowed) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    const ask = () => { if (document.visibilityState !== 'visible') return; fetch('/api/admin/notifications', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (live && d) setN(d.editedOrders || 0); }).catch(() => {}); };
    ask(); const t = setInterval(ask, 60000);
    return () => { live = false; clearInterval(t); };
  }, [allowed]);
  return n;
}

export default function AdminShell({ name, perms, children }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const edited = useEditedCount(perms.includes('orders'));
  useEffect(() => setOpen(false), [path]);
  // Tells this browser's shop pages not to create visitor rows or Clarity recordings for staff.
  useEffect(() => { try { localStorage.setItem('brhma_staff', '1'); } catch { /* optional */ } }, []);
  const signOut = async () => { await browserClient()?.auth.signOut(); window.location.assign('/admin/login'); };
  return (
    <div className="a-app">
      <header className="a-bar">
        <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.5" /></svg></button>
        <strong>BRHMA</strong><span />
      </header>
      {open && <button type="button" className="a-scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <aside className={'a-side' + (open ? ' a-open' : '')}>
        <p className="a-brand">BRHMA<small>Admin</small></p>
        <nav>
          {TABS.filter(([k]) => perms.includes(k)).map(([k, label]) => <Link key={k} href={'/admin/' + k} prefetch={false} aria-current={path.startsWith('/admin/' + k) ? 'page' : undefined}>{label}{k === 'orders' && edited > 0 && <span className="a-count" aria-label={edited + ' edited orders'}>{edited}</span>}</Link>)}
        </nav>
        <div className="a-me"><p>{name}</p><a href="/" target="_blank" rel="noopener">View shop</a><button type="button" onClick={signOut}>Sign out</button></div>
      </aside>
      <main className="a-main">{children}</main>
    </div>
  );
}
