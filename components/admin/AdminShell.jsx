'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TABS } from '@/lib/permissions';
import { browserClient } from '@/lib/supabase-browser';

export default function AdminShell({ name, perms, children }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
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
          {TABS.filter(([k]) => perms.includes(k)).map(([k, label]) => <Link key={k} href={'/admin/' + k} prefetch={false} aria-current={path.startsWith('/admin/' + k) ? 'page' : undefined}>{label}</Link>)}
        </nav>
        <div className="a-me"><p>{name}</p><a href="/" target="_blank" rel="noopener">View shop</a><button type="button" onClick={signOut}>Sign out</button></div>
      </aside>
      <main className="a-main">{children}</main>
    </div>
  );
}
