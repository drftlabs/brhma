'use client';
import { useEffect, useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useStore } from './StoreProvider';
import { PIXEL_ID, cleanPixelId } from '@/lib/meta-pixel';

/** Loads the Meta Pixel set in Admin > Settings, then reports each page view. Skipped for staff pages and bots. */
export default function MetaPixel() {
  const { settings } = useStore();
  const id = cleanPixelId(settings.store.meta_pixel_id);
  const path = usePathname();
  const on = PIXEL_ID.test(id) && !path.startsWith('/admin') && !path.startsWith('/o/') && !path.startsWith('/r/');

  // Runs before any page's own events, so the first ones are not lost.
  useLayoutEffect(() => {
    if (!on || navigator.webdriver || window.__brhmaPixel === id) return;
    if (!window.fbq) {
      const q = function fbq() { q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments); };
      q.push = q; q.loaded = true; q.version = '2.0'; q.queue = [];
      window.fbq = q; window._fbq = q;
      const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
    }
    window.fbq('init', id);
    window.__brhmaPixel = id;
  }, [on, id]);

  useEffect(() => { if (on && window.__brhmaPixel === id) window.fbq('track', 'PageView'); }, [on, id, path]);
  return null;
}
