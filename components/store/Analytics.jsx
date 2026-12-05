'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { load, save, track } from './client';

/** First-party analytics. A row with no duration is a page view; a row with duration is time spent. */
export default function Analytics() {
  const path = usePathname();
  useEffect(() => {
    if (path.startsWith('/admin') || path.startsWith('/o/') || path.startsWith('/r/')) return undefined; // private links
    const params = new URLSearchParams(location.search);
    let first = load('brhma_source', null);
    if (params.get('utm_source') || !first) {
      first = { utm: params.get('utm_source') || '', referrer: document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '' };
      save('brhma_source', first);
    }
    track('view', first);
    let start = Date.now(); let seen = 0; let sent = false;
    const send = () => {
      if (sent) return;
      sent = true;
      const duration = Math.round((seen + (start ? Date.now() - start : 0)) / 1000);
      // Very short visits (instant bounces from ads) skip this second call.
      if (duration >= 5) track('view', { duration, path });
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') { seen += start ? Date.now() - start : 0; start = 0; }
      else if (!start) start = Date.now();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', send);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', send); send(); };
  }, [path]);
  return null;
}
