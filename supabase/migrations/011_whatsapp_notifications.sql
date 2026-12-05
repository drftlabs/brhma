-- WhatsApp order messages, customer order edits, WhatsApp cart recovery. Safe to run twice.

-- One row per WhatsApp message the shop sends on its own. unique (kind, ref) is what stops a message going out twice.
create table if not exists wa_messages (
  id bigint generated always as identity primary key,
  kind text not null, ref text not null, phone text,
  message_id text, error_code text,
  created_at timestamptz not null default now(),
  unique (kind, ref)
);
-- People who replied STOP to a marketing message. We never send them a reminder again.
create table if not exists wa_optouts (phone text primary key, created_at timestamptz not null default now());

alter table orders add column if not exists edited_at timestamptz;
alter table orders add column if not exists edit_count integer not null default 0;

-- Every change a customer makes to their own order, for the admin to see.
create table if not exists order_edits (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  summary jsonb not null default '[]'::jsonb,
  old_total integer not null, new_total integer not null,
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists order_edits_order_idx on order_edits (order_id, created_at desc);
create index if not exists order_edits_unseen_idx on order_edits (created_at) where seen_at is null;

alter table checkouts add column if not exists whatsapp_optin boolean not null default false;
alter table checkouts add column if not exists wa_reminder_sent_at timestamptz;
alter table checkouts add column if not exists recovery_code text;
create index if not exists checkouts_recovery_idx on checkouts (updated_at) where wa_reminder_sent_at is null and recovered_order_id is null;

alter table wa_messages enable row level security;
alter table wa_optouts enable row level security;
alter table order_edits enable row level security;

-- Changes one order for the customer in a single step: gives back the old stock, takes the new stock, saves the order and the
-- edit record. If any new item is short, nothing changes. Refuses once the order has shipped (checked again here, under a lock).
create or replace function edit_order(p_id uuid, p_items jsonb, p_patch jsonb, p_summary jsonb, p_old_total int)
returns boolean language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; it jsonb; new_total int := (p_patch->>'total')::int;
begin
  select * into o from orders where id = p_id for update;
  if not found or o.status not in ('paid','processing') or o.stage in ('shipped','out_for_delivery','delivered') then return false; end if;
  if o.total <> p_old_total then raise exception 'ORDER_CHANGED'; end if;
  if o.stock_deducted then
    for it in select * from jsonb_array_elements(o.items) loop
      if coalesce((it->>'short')::boolean, false) = false then perform increment_stock((it->>'productId')::uuid, it->>'size', (it->>'qty')::int); end if;
    end loop;
    for it in select * from jsonb_array_elements(p_items) loop
      if not decrement_stock((it->>'productId')::uuid, it->>'size', (it->>'qty')::int) then raise exception 'SOLD_OUT %', it->>'name'; end if;
    end loop;
    update customers set total_spent = greatest(total_spent - o.total + new_total, 0) where email = lower(o.email);
  end if;
  update orders set
    items = p_items, subtotal = (p_patch->>'subtotal')::int, discount_code = nullif(p_patch->>'discount_code', ''), discount_amount = (p_patch->>'discount_amount')::int,
    prepaid_discount = (p_patch->>'prepaid_discount')::int, shipping = (p_patch->>'shipping')::int, cod_fee = (p_patch->>'cod_fee')::int, total = new_total,
    due_now = (p_patch->>'due_now')::int,
    address = coalesce(p_patch->>'address', address), landmark = coalesce(p_patch->>'landmark', landmark), pincode = coalesce(p_patch->>'pincode', pincode),
    city = coalesce(p_patch->>'city', city), state = coalesce(p_patch->>'state', state),
    latitude = case when p_patch ? 'address' then null else latitude end, longitude = case when p_patch ? 'address' then null else longitude end,
    address_source = case when p_patch ? 'address' then 'typed' else address_source end, google_pin = case when p_patch ? 'address' then null else google_pin end,
    address_check_result = coalesce(p_patch->>'address_check_result', address_check_result),
    address_check_reasons = coalesce(p_patch->'address_check_reasons', address_check_reasons),
    edited_at = now(), edit_count = edit_count + 1
   where id = p_id;
  insert into order_edits (order_id, summary, old_total, new_total) values (p_id, p_summary, p_old_total, new_total);
  return true;
end $$;
revoke all on function edit_order(uuid, jsonb, jsonb, jsonb, int) from public, anon, authenticated;
grant execute on function edit_order(uuid, jsonb, jsonb, jsonb, int) to service_role;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
revoke all on wa_messages, wa_optouts, order_edits from anon, authenticated;
