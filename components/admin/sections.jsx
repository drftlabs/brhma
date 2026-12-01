'use client';
// Settings for each simple admin section.
import CrudPage from './CrudPage';
import { Badge } from './ui';
import { SizesField, StoryField } from './ProductFields';
import { rupees, when } from '@/lib/format';

const yes = (v) => (v ? 'Yes' : 'No');
const named = (k) => (l) => (l[k] || []).map((x) => [x.slug, x.name]);
const NAME = { k: 'name', label: 'Name', type: 'text', required: true };
const SLUG = { k: 'slug', label: 'Web address name', type: 'text', help: 'Leave empty to create it from the name.' };
const ACTIVE = { k: 'active', label: 'Visible in the shop', type: 'bool' };
const SORT = { k: 'sort_order', label: 'Order (small numbers come first)', type: 'int' };

export const Products = () => (
  <CrudPage table="products" title="Products" noun="product" lookups={['collections', 'tags', 'colors']}
    intro="Change stock and add sizes in Inventory. To stop selling a product, untick Visible. That is safer than deleting it."
    blank={{ name: '', price: 3100, images: [], extra_images: [], sizes: { 30: 0, 32: 0, 34: 0, 36: 0 }, colors: [], tags: [], collection_ids: [], details: [], active: false, featured: false, low_stock: 3, sort_order: 10, content: {} }}
    columns={[
      { k: 'name', label: 'Product', render: (r) => <span className="a-prod">{r.images?.[0] && <img src={r.images[0]} alt="" />}{r.name}</span> },
      { k: 'price', label: 'Price', render: (r) => rupees(r.price) },
      { k: 'stock', label: 'Stock', render: (r) => Object.values(r.sizes || {}).reduce((s, n) => s + Number(n), 0) },
      { k: 'active', label: 'Visible', render: (r) => yes(r.active) },
    ]}
    fields={[
      NAME, SLUG,
      { k: 'price', label: 'Price (₹)', type: 'int', required: true },
      { k: 'compare_price', label: 'Compare price (₹, optional)', type: 'int', help: 'For a real earlier price only. From 1 Jan 2027 a shown “prior price” must be the lowest price of the last 30 days. The designed product page does not display this field.' },
      { k: 'sku', label: 'SKU', type: 'text' },
      { k: 'description', label: 'Description (leave a blank line between paragraphs)', type: 'longtext', rows: 8 },
      { k: 'details', label: 'Product details, one per line as “Label: text”', type: 'lines', rows: 6 },
      { k: 'images', label: 'Main photo (the first one is used)', type: 'images', help: 'Front view, 4:5.' },
      { k: 'extra_images', label: 'Gallery photos', type: 'images' },
      // Sizes can only be set when a product is created. Afterwards use Inventory, so live stock is never overwritten.
      { k: 'sizes', label: 'Sizes', type: 'custom', createOnly: true, render: (v, set) => <SizesField key="sizes" value={v} set={set} /> },
      { k: 'colors', label: 'Colours', type: 'many', options: named('colors') },
      { k: 'tags', label: 'Tags', type: 'many', options: named('tags') },
      { k: 'collection_id', label: 'Main collection', type: 'select', options: (l) => [['', 'None'], ...(l.collections || []).map((c) => [c.id, c.name])] },
      { k: 'collection_ids', label: 'Also show in', type: 'many', options: (l) => (l.collections || []).map((c) => [c.id, c.name]) },
      { k: 'content', label: 'Story', type: 'custom', render: (v, set) => <StoryField key="story" value={v} set={set} /> },
      { k: 'featured', label: 'Featured', type: 'bool' }, ACTIVE,
      { k: 'low_stock', label: 'Warn when a size has this many or fewer', type: 'int' }, SORT,
    ]} />
);

export const Collections = () => <CrudPage table="collections" title="Collections" noun="collection" intro="Collections group products. There is no separate collection page in this build." blank={{ name: '', active: true, sort_order: 1 }}
  columns={[{ k: 'name', label: 'Name' }, { k: 'slug', label: 'Web name' }, { k: 'active', label: 'Visible', render: (r) => yes(r.active) }]}
  fields={[NAME, SLUG, { k: 'description', label: 'Description', type: 'longtext' }, { k: 'image', label: 'Image', type: 'image' }, ACTIVE, SORT]} />;
export const Tags = () => <CrudPage table="tags" title="Tags" noun="tag" blank={{ name: '', bg: '#141416', fg: '#f2efe8' }}
  columns={[{ k: 'name', label: 'Tag', render: (r) => <span className="a-badge" style={{ background: r.bg, color: r.fg }}>{r.name}</span> }, { k: 'slug', label: 'Web name' }]}
  fields={[NAME, SLUG, { k: 'bg', label: 'Background colour', type: 'colour' }, { k: 'fg', label: 'Text colour', type: 'colour' }]} />;
export const Colors = () => <CrudPage table="colors" title="Colours" noun="colour" blank={{ name: '', hex: '#141416' }}
  columns={[{ k: 'name', label: 'Colour', render: (r) => <><i className="a-dot" style={{ background: r.hex }} />{r.name}</> }, { k: 'hex', label: 'Code' }]}
  fields={[NAME, SLUG, { k: 'hex', label: 'Colour', type: 'colour' }]} />;
export const Slides = () => <CrudPage table="slides" title="Hero slides" noun="slide" intro="The designed home page has one hero photo: the first visible slide replaces it. Use a 4:5 photo of one person, front view. With no slide, the first product’s main photo is used." blank={{ title: '', active: true, sort_order: 1 }}
  columns={[{ k: 'image_desktop', label: 'Image', render: (r) => (r.image_desktop || r.image_mobile ? <img className="a-thumb" src={r.image_desktop || r.image_mobile} alt="" /> : 'None') }, { k: 'title', label: 'Name' }, { k: 'active', label: 'Visible', render: (r) => yes(r.active) }, { k: 'sort_order', label: 'Order' }]}
  fields={[{ k: 'title', label: 'Name (for your reference)', type: 'text' }, { k: 'image_desktop', label: 'Hero image', type: 'image' }, { k: 'image_mobile', label: 'Phone image (used only if the hero image is empty)', type: 'image' }, { k: 'subtitle', label: 'Subtitle (stored, not shown by this design)', type: 'text' }, { k: 'link', label: 'Link (stored, not shown by this design)', type: 'text' }, ACTIVE, SORT]} />;
export const Blocks = () => <CrudPage table="blocks" title="Home sections" noun="section" canCreate={false} canDelete={false} intro="Hide a section or change its order number. The hero stays first and the footer last." nameOf={(r) => r.label}
  columns={[{ k: 'sort_order', label: 'Order' }, { k: 'label', label: 'Section' }, { k: 'visible', label: 'Visible', render: (r) => yes(r.visible) }]}
  fields={[{ k: 'visible', label: 'Show on the home page', type: 'bool' }, SORT]} />;
export const Discounts = () => <CrudPage table="discounts" title="Discounts" noun="code" blank={{ code: '', type: 'percent', value: 10, min_order: 0, max_uses: '', expires_at: '', active: true }}
  columns={[{ k: 'code', label: 'Code' }, { k: 'value', label: 'Gives', render: (r) => (r.type === 'percent' ? r.value + '% off' : rupees(r.value) + ' off') }, { k: 'min_order', label: 'Minimum', render: (r) => rupees(r.min_order) }, { k: 'used', label: 'Used', render: (r) => `${r.used}${r.max_uses != null ? ' of ' + r.max_uses : ''}` }, { k: 'expires_at', label: 'Expires', render: (r) => when(r.expires_at) || 'Never' }, { k: 'active', label: 'On', render: (r) => yes(r.active) }]}
  fields={[{ k: 'code', label: 'Code', type: 'text', required: true }, { k: 'type', label: 'Type', type: 'select', options: [['percent', 'Percent off'], ['flat', 'Fixed rupees off']] }, { k: 'value', label: 'Value', type: 'int', required: true }, { k: 'min_order', label: 'Minimum order (₹)', type: 'int' }, { k: 'max_uses', label: 'Maximum uses (empty = no limit)', type: 'int' }, { k: 'expires_at', label: 'Expires (empty = never)', type: 'date' }, { k: 'active', label: 'Code is on', type: 'bool' }]} />;
export const Messages = () => <CrudPage table="messages" title="Messages" noun="message" canCreate={false} intro="Complaints need an acknowledgement within 48 hours and a resolution within one month. The customer is emailed a copy automatically when Resend is set up." nameOf={(r) => r.name}
  columns={[{ k: 'created_at', label: 'Received', render: (r) => <>{when(r.created_at)}<br /><small>MSG-{r.id.slice(0, 8).toUpperCase()}</small></> }, { k: 'kind', label: 'Type', render: (r) => (r.kind === 'complaint' ? <b>Complaint</b> : 'Question') }, { k: 'name', label: 'From', render: (r) => <>{r.name}<br /><a href={'mailto:' + r.email}>{r.email}</a>{r.phone && <><br />{r.phone}</>}</> }, { k: 'body', label: 'Message', render: (r) => <span className="a-msg">{r.order_number && <b>{r.order_number} </b>}{r.body}</span> }, { k: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> }]}
  fields={[{ k: 'status', label: 'Status', type: 'select', options: [['new', 'New'], ['in_progress', 'In progress'], ['resolved', 'Resolved']] }, { k: 'admin_note', label: 'Staff note', type: 'longtext' }]} />;
