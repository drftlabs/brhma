export const TABS = [
  ['dashboard', 'Dashboard'], ['analytics', 'Analytics'], ['visitors', 'Visitors'], ['orders', 'Orders'], ['customers', 'Customers'], ['abandoned', 'Abandoned'], ['risk', 'Risky checkouts'], ['discounts', 'Discounts'],
  ['messages', 'Messages'], ['products', 'Products'], ['inventory', 'Inventory'], ['media', 'Media'], ['collections', 'Collections'], ['tags', 'Tags'],
  ['colors', 'Colours'], ['content', 'Home & story pages'], ['blocks', 'Home sections'], ['pages', 'Legal pages'], ['settings', 'Settings'],
];
export const ALL_PERMISSIONS = [...TABS.map((t) => t[0]), 'orders_delete'];
export const PERMISSION_LABELS = { ...Object.fromEntries(TABS), orders_delete: 'Delete orders permanently' };
export function effectivePermissions(admin, role) {
  if (!admin || !admin.active) return [];
  if (admin.is_owner) return ALL_PERMISSIONS;
  return [...new Set([...(admin.permissions || []), ...(role?.permissions || [])])].filter((p) => ALL_PERMISSIONS.includes(p));
}
export const staffDomain = () => {
  try { return 'staff.' + new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname.replace(/^www\./, ''); } catch { return 'staff.yourdomain.com'; }
};
export const loginEmail = (idOrEmail) => { const v = String(idOrEmail).trim().toLowerCase(); return v.includes('@') ? v : `${v}@${staffDomain()}`; };
