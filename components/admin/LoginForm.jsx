'use client';
import { useEffect, useState } from 'react';
import { browserClient } from '@/lib/supabase-browser';
import { loginEmail } from '@/lib/permissions';

export default function LoginForm() {
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get('denied')) setMessage('This account has no admin access, or it has been switched off.'); }, []);
  const submit = async (e) => {
    e.preventDefault();
    const sb = browserClient();
    if (!sb) { setMessage('Connect Supabase first. See DEPLOYMENT.md.'); return; }
    setBusy(true); setMessage('');
    const { error } = await sb.auth.signInWithPassword({ email: loginEmail(id), password });
    if (error) { setBusy(false); setMessage('Wrong User ID, email or password.'); return; }
    window.location.assign('/admin');
  };
  return (
    <main className="a-login">
      <form className="s-form" onSubmit={submit}>
        <p className="a-brand">BRHMA<small>Admin</small></p>
        <label className="s-field a-field"><span>User ID or email</span><input value={id} onChange={(e) => setId(e.target.value)} required autoCapitalize="none" autoComplete="username" /></label>
        <label className="s-field a-field"><span>Password</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        <button type="submit" className="s-btn s-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="s-error" role="alert">{message}</p>
      </form>
    </main>
  );
}
