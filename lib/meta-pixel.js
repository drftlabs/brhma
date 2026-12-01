// Meta (Facebook) Pixel helpers. Pure and browser-safe. Content ids are the product web names (slugs).
export const PIXEL_ID = /^\d{8,20}$/;
export const cleanPixelId = (v) => String(v ?? '').trim();

/** Shapes the data Meta expects. Values are in rupees. */
export const lineData = (lines) => {
  const list = (lines || []).filter((l) => l && l.id);
  return {
    content_ids: list.map((l) => String(l.id)), content_type: 'product', currency: 'INR',
    value: Math.round(list.reduce((s, l) => s + (Number(l.price) || 0) * (Number(l.qty) || 1), 0) * 100) / 100,
    contents: list.map((l) => ({ id: String(l.id), quantity: Number(l.qty) || 1, item_price: Number(l.price) || 0 })),
    num_items: list.reduce((s, l) => s + (Number(l.qty) || 1), 0),
  };
};
