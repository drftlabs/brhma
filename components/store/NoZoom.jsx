'use client';
import { useEffect } from 'react';

/** iPhones ignore the viewport rule for pinch zoom, so the pinch gesture itself is stopped. */
export default function NoZoom() {
  useEffect(() => {
    const stop = (e) => e.preventDefault();
    const pinch = (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); };
    document.addEventListener('gesturestart', stop);
    document.addEventListener('gesturechange', stop);
    document.addEventListener('touchmove', pinch, { passive: false });
    return () => { document.removeEventListener('gesturestart', stop); document.removeEventListener('gesturechange', stop); document.removeEventListener('touchmove', pinch); };
  }, []);
  return null;
}
