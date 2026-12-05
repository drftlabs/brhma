// Repeat-order marking: the 2nd and later order from the same customer (same email or same phone) goes to the call centre.
export const repeatInfo = (priorOrders) => {
  const n = Math.max(0, Math.floor(Number(priorOrders) || 0)) + 1;
  return { customer_order_no: n, repeat_order: n > 1 };
};

/** Counts earlier confirmed orders for this email or phone. Two plain queries, no string-built filters. */
export async function countPriorOrders(client, email, phone) {
  const ids = new Set();
  const add = async (col, val) => {
    if (!val) return;
    let q = client.from('orders').select('id').neq('status', 'pending_payment').limit(500);
    q = col === 'email' ? q.ilike('email', val.replace(/[\\%_]/g, '\\$&')) : q.eq(col, val);
    const { data, error } = await q;
    if (error) throw error;
    (data || []).forEach((r) => ids.add(r.id));
  };
  await add('email', String(email || '').trim().toLowerCase());
  await add('phone', phone);
  return ids.size;
}
