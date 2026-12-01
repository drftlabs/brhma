'use client';
import { useEffect } from 'react';
import { pixel } from './pixel';
import { lineData } from '@/lib/meta-pixel';
import { load, save } from './client';

/** Reports one Purchase per confirmed order. Refreshing the page does not report it again. */
export default function PurchasePixel({ orderNumber, total, items }) {
  useEffect(() => {
    const seen = load('brhma_px_orders', []);
    if (seen.includes(orderNumber)) return;
    // Purchase is reported with the order total (items, shipping and COD charge, less any code).
    pixel('Purchase', { ...lineData(items), value: Number(total) || 0 }, 'purchase-' + orderNumber);
    save('brhma_px_orders', [...seen.slice(-19), orderNumber]);
  }, [orderNumber]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
