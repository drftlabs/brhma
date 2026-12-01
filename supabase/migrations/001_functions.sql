-- Atomic server functions. Safe to run again.
create or replace function next_order_number(p_prefix text) returns text language sql security definer set search_path = public as
$$ select p_prefix || '-' || nextval('order_number_seq')::text $$;

create or replace function decrement_stock(p_id uuid, p_size text, p_qty int) returns boolean language plpgsql security definer set search_path = public as $$
begin
  update products set sizes = jsonb_set(sizes, array[p_size], to_jsonb((sizes->>p_size)::int - p_qty))
   where id = p_id and p_qty > 0 and sizes ? p_size and (sizes->>p_size)::int >= p_qty;
  return found;
end $$;

create or replace function increment_stock(p_id uuid, p_size text, p_qty int) returns boolean language plpgsql security definer set search_path = public as $$
begin
  update products set sizes = jsonb_set(sizes, array[p_size], to_jsonb(coalesce((sizes->>p_size)::int, 0) + p_qty), true)
   where id = p_id and p_qty > 0;
  return found;
end $$;

create or replace function use_discount(p_code text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  update discounts set used = used + 1 where code = upper(p_code) and (max_uses is null or used < max_uses);
  return found;
end $$;

-- Confirms a pending order exactly once. The status guard makes the browser verify call and the webhook safe to race.
-- Payment arrives before stock is taken, so a shortfall is recorded on the order for staff instead of failing.
create or replace function confirm_order(p_id uuid, p_status text, p_amount_paid int, p_payment_id text, p_phone_verified boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; it jsonb; short text := '';
begin
  update orders set status = p_status, stage = 'confirmed', amount_paid = p_amount_paid,
      razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id),
      phone_verified = phone_verified or p_phone_verified,
      paid_at = case when p_amount_paid > 0 then now() else paid_at end,
      stage_times = stage_times || jsonb_build_object('confirmed', now()),
      stock_deducted = true
   where id = p_id and status = 'pending_payment' returning * into o;
  if not found then return false; end if;
  for it in select * from jsonb_array_elements(o.items) loop
    if not decrement_stock((it->>'productId')::uuid, it->>'size', (it->>'qty')::int) then
      short := short || ' ' || (it->>'name') || ' size ' || (it->>'size') || ';';
      update orders set items = (select jsonb_agg(case when e->>'productId' = it->>'productId' and e->>'size' = it->>'size' then e || '{"short":true}'::jsonb else e end) from jsonb_array_elements(items) e) where id = p_id;
    end if;
  end loop;
  if short <> '' then update orders set notes = trim(coalesce(notes,'') || ' STOCK SHORTFALL:' || short) where id = p_id; end if;
  if o.discount_code is not null then
    if not use_discount(o.discount_code) then update orders set notes = trim(coalesce(notes,'') || ' Discount limit was already reached.') where id = p_id; end if;
  end if;
  insert into customers (email, name, phone, city, state, orders_count, total_spent, last_order_at)
    values (lower(o.email), o.name, o.phone, o.city, o.state, 1, o.total, now())
    on conflict (email) do update set name = excluded.name, phone = excluded.phone, city = excluded.city, state = excluded.state,
      orders_count = customers.orders_count + 1, total_spent = customers.total_spent + excluded.total_spent, last_order_at = now();
  if o.session_id is not null then update checkouts set recovered_order_id = o.id where session_id = o.session_id; end if;
  return true;
end $$;

-- Cancels once and puts stock back once.
create or replace function cancel_order(p_id uuid, p_reason text) returns boolean language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; it jsonb;
begin
  select * into o from orders where id = p_id for update;
  if not found or o.status in ('cancelled','refunded','delivered') then return false; end if;
  if o.stock_deducted then
    for it in select * from jsonb_array_elements(o.items) loop
      if coalesce((it->>'short')::boolean, false) = false then perform increment_stock((it->>'productId')::uuid, it->>'size', (it->>'qty')::int); end if;
    end loop;
    update customers set orders_count = greatest(orders_count - 1, 0), total_spent = greatest(total_spent - o.total, 0) where email = lower(o.email);
  end if;
  update orders set status = 'cancelled', cancelled_at = now(), cancel_reason = p_reason, stock_deducted = false,
    stage_times = stage_times || jsonb_build_object('cancelled', now()) where id = p_id;
  return true;
end $$;

-- Sliding-window rate limit shared by all serverless instances.
create or replace function hit_rate_limit(p_key text, p_max int, p_seconds int) returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  delete from rate_limits where key = p_key and at < now() - make_interval(secs => p_seconds);
  if (select count(*) from rate_limits where key = p_key) >= p_max then return false; end if;
  insert into rate_limits (key) values (p_key);
  return true;
end $$;

-- Counts a code attempt before the code is compared, so parallel guesses cannot pass the limit.
create or replace function otp_take_attempt(p_id uuid, p_max int) returns boolean language plpgsql security definer set search_path = public as $$
begin
  update otp_codes set attempts = attempts + 1 where id = p_id and attempts < p_max and not verified and expires_at > now();
  return found;
end $$;

-- These run only with the service role key.
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('next_order_number','decrement_stock','increment_stock','use_discount','confirm_order','cancel_order','hit_rate_limit','otp_take_attempt')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
