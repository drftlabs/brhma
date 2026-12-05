import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repeatInfo, countPriorOrders } from '../lib/repeat-orders.js';

test('first order is not a repeat, second and later are', () => {
  assert.deepEqual(repeatInfo(0), { customer_order_no: 1, repeat_order: false });
  assert.deepEqual(repeatInfo(1), { customer_order_no: 2, repeat_order: true });
  assert.deepEqual(repeatInfo(4), { customer_order_no: 5, repeat_order: true });
  assert.equal(repeatInfo(undefined).repeat_order, false);
});

test('prior orders match on email or phone without double counting', async () => {
  const rows = [{ id: 'a', email: 'x@y.com', phone: '1' }, { id: 'b', email: 'z@y.com', phone: '1' }];
  const client = { from: () => { const f = {}; const q = { select: () => q, neq: () => q, limit: () => q, ilike: (c, v) => { f.c = c; f.v = v; return q; }, eq: (c, v) => { f.c = c; f.v = v; return q; },
    then: (res) => res({ data: rows.filter((r) => (f.c === 'email' ? r.email === f.v : r.phone === f.v)).map((r) => ({ id: r.id })), error: null }) }; return q; } };
  assert.equal(await countPriorOrders(client, 'X@Y.com', '1'), 2);
  assert.equal(await countPriorOrders(client, 'new@y.com', '9'), 0);
});
