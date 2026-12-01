// What the generic admin editor may read and write. Anything not listed here is rejected.
import { CheckoutError } from './pricing';
import { slugify } from './format';

export const TABLES = {
  products: { perm: 'products', readers: ['inventory', 'collections'], order: ['sort_order', true], slugFrom: 'name', required: ['name', 'slug', 'price'],
    fields: { name: 'text', slug: 'slug', description: 'longtext', price: 'int', compare_price: 'int?', sku: 'text?', images: 'list', extra_images: 'list', sizes: 'sizes', colors: 'list', tags: 'list', collection_id: 'uuid?', collection_ids: 'uuids', details: 'list', featured: 'bool', active: 'bool', low_stock: 'int', sort_order: 'int', content: 'object' } },
  collections: { perm: 'collections', readers: ['products'], order: ['sort_order', true], slugFrom: 'name', required: ['name', 'slug'], fields: { name: 'text', slug: 'slug', description: 'longtext', image: 'url?', active: 'bool', sort_order: 'int' } },
  tags: { perm: 'tags', readers: ['products'], order: ['name', true], slugFrom: 'name', required: ['name', 'slug'], fields: { name: 'text', slug: 'slug', bg: 'colour', fg: 'colour' } },
  colors: { perm: 'colors', readers: ['products'], order: ['name', true], slugFrom: 'name', required: ['name', 'slug', 'hex'], fields: { name: 'text', slug: 'slug', hex: 'colour' } },
  slides: { perm: 'slides', order: ['sort_order', true], required: [], fields: { title: 'text?', subtitle: 'text?', image_desktop: 'url?', image_mobile: 'url?', link: 'url?', active: 'bool', sort_order: 'int' } },
  blocks: { perm: 'blocks', order: ['sort_order', true], required: ['key', 'label'], noDelete: true, noCreate: true, fields: { key: 'text', label: 'text', visible: 'bool', sort_order: 'int' } },
  discounts: { perm: 'discounts', order: ['created_at', false], required: ['code', 'type', 'value'], fields: { code: 'code', type: 'discount-type', value: 'int', min_order: 'int', max_uses: 'int?', expires_at: 'date?', active: 'bool' } },
  messages: { perm: 'messages', order: ['created_at', false], required: [], noCreate: true, fields: { status: 'message-status', admin_note: 'longtext' } },
};

const fail = (field, why) => { throw new CheckoutError(`${field.replace(/_/g, ' ')}: ${why}`, 422); };
const URL_OK = /^(https?:\/\/|\/(?!\/))\S*$/;

export function coerce(field, type, v) {
  const optional = type.endsWith('?');
  const base = optional ? type.slice(0, -1) : type;
  if (optional && (v === '' || v === null || v === undefined)) return null;
  const text = () => String(v ?? '').trim().slice(0, 20000);
  if (base === 'text' || base === 'longtext') return text();
  if (base === 'slug') { const s = slugify(v); return s || fail(field, 'use letters or numbers.'); }
  if (base === 'code') { const s = text().toUpperCase(); return /^[A-Z0-9_-]{2,40}$/.test(s) ? s : fail(field, 'use letters, numbers, - or _.'); }
  if (base === 'int') { const n = Number(v === '' || v === null || v === undefined ? 0 : v); return Number.isInteger(n) && n >= 0 && n < 1e8 ? n : fail(field, 'enter a whole number, 0 or more.'); }
  if (base === 'bool') return Boolean(v);
  if (base === 'colour') return /^#[0-9a-f]{6}$/i.test(text()) ? text() : fail(field, 'use a colour like #141416.');
  if (base === 'url') return URL_OK.test(text()) ? text() : fail(field, 'use a link that starts with https:// or /.');
  if (base === 'list') {
    const list = (Array.isArray(v) ? v : String(v || '').split('\n')).map((s) => String(s).trim()).filter(Boolean).slice(0, 60);
    if (/images/.test(field) && list.some((s) => !URL_OK.test(s))) fail(field, 'each line must start with https:// or /.');
    return list;
  }
  if (base === 'sizes') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) fail(field, 'add at least one size.');
    return Object.fromEntries(Object.entries(v).map(([k, n]) => [String(k).trim().slice(0, 12), coerce(field, 'int', n)]).filter(([k]) => k));
  }
  if (base === 'uuid') return /^[0-9a-f-]{36}$/i.test(text()) ? text() : fail(field, 'choose from the list.');
  if (base === 'uuids') return (Array.isArray(v) ? v : []).map((s) => coerce(field, 'uuid', s));
  if (base === 'object') return v && typeof v === 'object' && !Array.isArray(v) && JSON.stringify(v).length < 40000 ? v : fail(field, 'is not valid.');
  if (base === 'date') { const d = new Date(v); return Number.isNaN(d.getTime()) ? fail(field, 'enter a valid date.') : d.toISOString(); }
  if (base === 'discount-type') return ['percent', 'flat'].includes(v) ? v : fail(field, 'choose percent or flat.');
  if (base === 'message-status') return ['new', 'in_progress', 'resolved'].includes(v) ? v : fail(field, 'choose a status.');
  return fail(field, 'is not allowed.');
}

export function cleanRow(config, input, { create }) {
  const row = {};
  const source = { ...input };
  if (create && config.slugFrom && !source.slug) source.slug = source[config.slugFrom];
  for (const [field, type] of Object.entries(config.fields)) if (source[field] !== undefined) row[field] = coerce(field, type, source[field]);
  if (create) for (const f of config.required) if (row[f] === undefined || row[f] === '') fail(f, 'is required.');
  for (const f of config.required) if (row[f] === '') fail(f, 'is required.');
  if (row.type === 'percent' && row.value > 100) fail('value', 'a percentage cannot be above 100.');
  if (config === TABLES.discounts && row.value === 0) fail('value', 'must be above 0.');
  return row;
}
