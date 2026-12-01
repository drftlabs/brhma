'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from './StoreProvider';

/** Empties the bag once the order is confirmed; while payment is still arriving, checks again. */
export default function SuccessEffects({ confirmed }) {
  const { clear, ready } = useStore();
  const router = useRouter();
  useEffect(() => { if (confirmed && ready) clear(); }, [confirmed, ready, clear]);
  useEffect(() => {
    if (confirmed) return undefined;
    let tries = 0;
    const t = setInterval(() => { tries += 1; router.refresh(); if (tries >= 12) clearInterval(t); }, 5000);
    return () => clearInterval(t);
  }, [confirmed, router]);
  return null;
}
