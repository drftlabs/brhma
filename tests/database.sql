-- Checks the order functions and Row Level Security. Run on a TEST database only, after all SQL files:
--   psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/database.sql
-- Everything is rolled back at the end.
begin;
update products set sizes = '{"30":2,"32":1}' where slug = 'orbit';
insert into discounts (code, type, value, max_uses) values ('TESTONE', 'percent', 10, 1);
create temp table t on commit drop as
  with p as (select id from products where slug = 'orbit'),
  o as (insert into orders (order_number, name, email, phone, address, landmark, city, state, pincode, items, subtotal, discount_code, total, payment_method, due_now, session_id)
    select 'TEST-1', 'Test', 'Test@Example.com', '9876543210', 'Address line', 'Landmark', 'City', 'State', '302001',
      jsonb_build_array(jsonb_build_object('productId', p.id, 'name', 'Orbit', 'size', '30', 'qty', 2, 'price', 3100)), 6200, 'TESTONE', 5580, 'online', 5580, 'sess-test-1' from p returning id)
  select o.id as order_id from o;
insert into checkouts (session_id, email) values ('sess-test-1', 'test@example.com');
do $$
declare v_id uuid := (select order_id from t); r boolean; s text;
begin
  r := confirm_order(v_id, 'paid', 5580, 'pay_test', false);
  assert r, 'first confirmation works';
  r := confirm_order(v_id, 'paid', 5580, 'pay_test', false);
  assert not r, 'second confirmation does nothing';
  assert (select sizes->>'30' from products where slug = 'orbit') = '0', 'stock taken exactly once';
  assert (select used from discounts where code = 'TESTONE') = 1, 'discount counted once';
  assert (select orders_count = 1 and total_spent = 5580 from customers where email = 'test@example.com'), 'customer saved';
  assert (select recovered_order_id = v_id from checkouts where session_id = 'sess-test-1'), 'checkout marked recovered';
  r := cancel_order(v_id, 'test'); assert r, 'cancel works';
  r := cancel_order(v_id, 'test'); assert not r, 'second cancel does nothing';
  assert (select sizes->>'30' from products where slug = 'orbit') = '2', 'stock returned exactly once';
  assert not decrement_stock((select id from products where slug = 'orbit'), '32', 2), 'cannot oversell';
  assert (select sizes->>'32' from products where slug = 'orbit') = '1', 'stock unchanged after refusal';
  assert not use_discount('TESTONE'), 'discount limit holds';
  assert hit_rate_limit('test-key', 2, 60) and hit_rate_limit('test-key', 2, 60) and not hit_rate_limit('test-key', 2, 60), 'rate limit';
  insert into otp_codes (phone, code_hash, expires_at) values ('9876543210', 'x', now() + interval '5 min');
  for i in 1..5 loop assert otp_take_attempt((select id from otp_codes where code_hash = 'x'), 5), 'attempt allowed'; end loop;
  assert not otp_take_attempt((select id from otp_codes where code_hash = 'x'), 5), 'sixth attempt refused';
  update products set active = false where slug = 'terrain';
end $$;
-- What a visitor's browser (anon key) can do.
set local role anon;
do $$
declare n int; ok boolean;
begin
  assert (select count(*) from products where slug = 'terrain') = 0, 'hidden product not readable';
  assert (select count(*) from products where slug = 'orbit') = 1, 'active product readable';
  -- Private tables: the browser key gets "permission denied", or no rows where an older project still grants access.
  declare t text; seen int; begin
    foreach t in array array['orders','customers','otp_codes','admins','messages','checkouts','discounts'] loop
      begin execute format('select count(*) from %I', t) into seen; exception when insufficient_privilege then seen := 0; end;
      assert seen = 0, t || ' not readable';
    end loop;
  end;
  ok := false;
  begin update products set price = 1; get diagnostics n = row_count; ok := n = 0; exception when insufficient_privilege then ok := true; end;
  assert ok, 'prices not writable';
  ok := false;
  begin insert into discounts (code, type, value) values ('HACK', 'percent', 100); exception when insufficient_privilege then ok := true; end;
  assert ok, 'cannot create discounts';
  ok := false;
  begin perform decrement_stock(gen_random_uuid(), '30', 1); exception when insufficient_privilege then ok := true; end;
  assert ok, 'cannot call stock functions';
  ok := false;
  begin perform confirm_order(gen_random_uuid(), 'paid', 1, 'x', true); exception when insufficient_privilege then ok := true; end;
  assert ok, 'cannot confirm orders';
end $$;
reset role;
-- What the shop's server (secret key) must be able to do. Fails if 005_grants.sql was not run.
set local role service_role;
do $$
declare v_number text;
begin
  perform count(*) from orders;
  perform count(*) from admins;
  perform count(*) from site_settings;
  insert into messages (name, email, body) values ('Test', 'test@example.com', 'A test message');
  insert into site_events (session_id, type) values ('grant-test', 'view');
  insert into whatsapp_events (phone, status) values ('9876543210', 'accepted');
  v_number := next_order_number('BR');
  assert v_number like 'BR-%', 'order numbers work';
  assert hit_rate_limit('grant-test', 1, 60), 'rate limit callable';
  delete from messages where email = 'test@example.com';
end $$;
reset role;
-- Admin tools (007): bulk stock never overwrites a number that has changed, and totals are right.
set local role service_role;
do $$
declare v_id uuid := (select id from products where slug = 'tide'); r jsonb; t jsonb;
begin
  update products set sizes = '{"30":4,"32":1}' where id = v_id;
  r := bulk_set_stock(jsonb_build_array(
    jsonb_build_object('id', v_id, 'size', '30', 'expected', 4, 'value', 10),
    jsonb_build_object('id', v_id, 'size', '32', 'expected', 5, 'value', 9),
    jsonb_build_object('id', v_id, 'size', '40', 'expected', null, 'value', 2),
    jsonb_build_object('id', gen_random_uuid(), 'size', '30', 'expected', null, 'value', 2),
    jsonb_build_object('id', v_id, 'size', '30', 'expected', 10, 'value', -1)));
  assert (r->>'applied')::int = 2, 'two changes applied: ' || r::text;
  assert jsonb_array_length(r->'skipped') = 3, 'stale, unknown and negative changes skipped';
  assert r->'skipped'->0->>'now' = '1', 'the live number is reported';
  assert (select sizes = '{"30":10,"32":1,"40":2}'::jsonb from products where id = v_id), 'only checked changes saved';

  delete from site_events;
  -- 1 June 2020, India time: A visits at 10:00, adds to bag, reaches checkout twice an hour apart.
  insert into site_events (session_id, visitor_id, type, referrer, utm_source, device, duration, created_at) values
    ('A','va','view','https://www.instagram.com/x',null,'mobile',null,'2020-06-01 10:00+05:30'),
    ('A','va','view',null,null,'mobile',40,'2020-06-01 10:01+05:30'),
    ('A','va','cart',null,null,'mobile',null,'2020-06-01 10:02+05:30'),
    ('A','va','checkout',null,null,'mobile',null,'2020-06-01 10:03+05:30'),
    ('A','va','checkout',null,null,'mobile',null,'2020-06-01 11:03+05:30'),
  -- B visits at 23:30 and refreshes checkout at once: not a re-checkout.
    ('B','vb','view','',null,'desktop',null,'2020-06-01 23:30+05:30'),
    ('B','vb','checkout',null,null,'desktop',null,'2020-06-01 23:31+05:30'),
    ('B','vb','checkout',null,null,'desktop',null,'2020-06-01 23:31:30+05:30'),
  -- C visits just after midnight, so on 2 June.
    ('C','vc','view',null,'insta','mobile',null,'2020-06-02 00:10+05:30');
  t := dashboard_traffic('2020-06-01 00:00+05:30', '2020-06-03 00:00+05:30', 'day');
  assert t->>'visits' = '3' and t->>'visitors' = '3' and t->>'views' = '3', t::text;
  assert t->>'carts' = '1' and t->>'checkouts' = '2' and t->>'recheckouts' = '1', t::text;
  assert (t->>'seconds')::numeric between 13 and 14, 'time per visit';
  assert t->'buckets'->0->>'k' = '2020-06-01T00:00' and t->'buckets'->0->>'visits' = '2' and t->'buckets'->1->>'visits' = '1', 'India days: ' || (t->'buckets')::text;
  assert (select count(*) from jsonb_array_elements(t->'sources') x where x->>'name' in ('instagram.com','insta','Direct') and x->>'visits' = '1') = 3, (t->'sources')::text;
  t := dashboard_traffic('2020-06-01 00:00+05:30', '2020-06-03 00:00+05:30', 'hour', 22, 1);
  assert t->>'visits' = '2', 'hours wrap past midnight';
  t := dashboard_traffic('2020-06-01 00:00+05:30', '2020-06-03 00:00+05:30', 'week', 0, 23, array[2]);
  assert t->>'visits' = '1' and t->'buckets'->0->>'k' = '2020-06-01T00:00', 'Tuesday only, week starts Monday';
  t := dashboard_traffic('2019-01-01', '2019-01-02', 'day');
  assert t->>'visits' = '0' and t->'buckets' = '[]'::jsonb and t->'sources' = '[]'::jsonb, 'empty period';
end $$;
reset role;
set local role anon;
do $$ declare ok boolean := false; begin
  begin perform dashboard_traffic(now() - interval '1 day', now(), 'day'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'browser cannot read traffic totals';
  ok := false;
  begin perform bulk_set_stock('[]'::jsonb); exception when insufficient_privilege then ok := true; end;
  assert ok, 'browser cannot change stock in bulk';
end $$;
reset role;
rollback;
\echo ALL DATABASE CHECKS PASSED
