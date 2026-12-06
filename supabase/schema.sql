-- BRHMA store: base tables. Safe to run more than once. Run this first, then migrations in number order.
create extension if not exists pgcrypto;

create table if not exists site_settings (key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());

create table if not exists collections (id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique, description text, image text, active boolean not null default true, sort_order int not null default 0, created_at timestamptz not null default now());
create table if not exists tags (id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique, bg text default '#141416', fg text default '#F2EFE8', created_at timestamptz not null default now());
create table if not exists colors (id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique, hex text not null default '#000000', created_at timestamptz not null default now());

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text not null unique, description text,
  price integer not null check (price >= 0), compare_price integer, sku text,
  images text[] not null default '{}', extra_images text[] not null default '{}',
  sizes jsonb not null default '{}'::jsonb,
  colors text[] not null default '{}', tags text[] not null default '{}',
  collection_id uuid references collections(id) on delete set null, collection_ids uuid[] not null default '{}',
  details text[] not null default '{}',
  featured boolean not null default false, active boolean not null default true,
  low_stock integer not null default 3, sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
-- Story fields used by the designed product page (element, Hindi, taglines, zoom points, gallery labels).
alter table products add column if not exists content jsonb not null default '{}'::jsonb;

create table if not exists slides (id uuid primary key default gen_random_uuid(), title text, subtitle text, image_desktop text, image_mobile text, link text, active boolean not null default true, sort_order int not null default 0, created_at timestamptz not null default now());
create table if not exists blocks (id uuid primary key default gen_random_uuid(), key text not null unique, label text not null, visible boolean not null default true, sort_order int not null default 0, config jsonb not null default '{}'::jsonb);
create table if not exists pages (slug text primary key, title text not null, body text not null default '', updated_at timestamptz not null default now());

create table if not exists discounts (id uuid primary key default gen_random_uuid(), code text not null unique, type text not null check (type in ('percent','flat')), value integer not null check (value > 0), min_order integer not null default 0, max_uses integer, used integer not null default 0, expires_at timestamptz, active boolean not null default true, created_at timestamptz not null default now(), check (type <> 'percent' or value <= 100));

create sequence if not exists order_number_seq start 100245;
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique, user_id uuid,
  name text not null, email text not null, phone text not null,
  address text not null, landmark text not null, city text not null, state text not null, pincode text not null,
  items jsonb not null, subtotal integer not null, discount_code text, discount_amount integer not null default 0,
  shipping integer not null default 0, cod_fee integer not null default 0, total integer not null,
  amount_paid integer not null default 0, due_now integer not null default 0,
  payment_method text not null check (payment_method in ('online','cod')),
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','processing','shipped','delivered','cancelled','refunded','rto','refused')),
  stage text not null default 'placed' check (stage in ('placed','confirmed','packed','shipped','out_for_delivery','delivered')),
  stage_times jsonb not null default '{}'::jsonb,
  razorpay_order_id text unique, razorpay_payment_id text,
  courier text, tracking_number text, tracking_url text,
  phone_verified boolean not null default false, notes text, session_id text,
  stock_deducted boolean not null default false, cod_collected_at timestamptz, refunded_at timestamptz,
  cancelled_at timestamptz, cancel_reason text,
  latitude double precision, longitude double precision, address_source text check (address_source is null or address_source in ('gps','google','typed')), google_pin text,
  address_check_result text check (address_check_result is null or address_check_result in ('pass','flag')), address_check_reasons jsonb not null default '[]'::jsonb, address_confirm_sent_at timestamptz,
  prepaid_discount integer not null default 0, bundle_discount integer not null default 0,
  created_at timestamptz not null default now(), paid_at timestamptz, shipped_at timestamptz, delivered_at timestamptz
);
create index if not exists orders_created_idx on orders (created_at desc);
create index if not exists orders_email_idx on orders (lower(email));
create index if not exists orders_phone_idx on orders (phone);

create table if not exists customers (id uuid primary key default gen_random_uuid(), email text not null unique, name text, phone text, city text, state text, orders_count int not null default 0, total_spent int not null default 0, last_order_at timestamptz, notes text, created_at timestamptz not null default now());
create table if not exists wishlist (user_id uuid not null, product_id uuid not null references products(id) on delete cascade, created_at timestamptz not null default now(), primary key (user_id, product_id));
create table if not exists messages (id uuid primary key default gen_random_uuid(), kind text not null default 'contact' check (kind in ('contact','complaint')), name text not null, email text not null, phone text, order_number text, body text not null, status text not null default 'new' check (status in ('new','in_progress','resolved')), admin_note text, created_at timestamptz not null default now());
create table if not exists checkouts (session_id text primary key, name text, email text, phone text, cart jsonb not null default '[]'::jsonb, value integer not null default 0, reminder_sent_at timestamptz, recovered_order_id uuid references orders(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists site_events (id bigint generated always as identity primary key, session_id text, visitor_id text, type text not null check (type in ('view','cart','checkout')), path text, referrer text, utm_source text, device text, city text, region text, country text, duration integer, created_at timestamptz not null default now());
create index if not exists site_events_created_idx on site_events (created_at desc);

create table if not exists otp_codes (id uuid primary key default gen_random_uuid(), phone text not null, code_hash text not null, expires_at timestamptz not null, attempts int not null default 0, verified boolean not null default false, consumed_at timestamptz, created_at timestamptz not null default now());
create index if not exists otp_phone_idx on otp_codes (phone, created_at desc);
create table if not exists whatsapp_events (id bigint generated always as identity primary key, message_id text, phone text, status text, error_code text, error_text text, created_at timestamptz not null default now());
create table if not exists rate_limits (key text not null, at timestamptz not null default now());
create index if not exists rate_limits_idx on rate_limits (key, at);

create table if not exists admin_roles (id uuid primary key default gen_random_uuid(), name text not null unique, permissions text[] not null default '{}', created_at timestamptz not null default now());
create table if not exists admins (user_id uuid primary key, username text not null unique, display_name text, role_id uuid references admin_roles(id) on delete set null, permissions text[] not null default '{}', is_owner boolean not null default false, active boolean not null default true, created_at timestamptz not null default now());

-- Visitors: one small row per visitor. No recordings, no event stream, no personal details are stored here.
-- Names are found at read time from orders and abandoned checkouts, so a visitor row can be deleted on its own.
create table if not exists visitors (
  visitor_id text primary key,
  number bigint generated always as identity,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  landing_path text, utm_source text, referrer text, device text, city text,
  pages integer not null default 0,
  seconds integer not null default 0,
  last_action text, last_action_detail text, last_action_at timestamptz,
  first_cart_at timestamptz, checkout_at timestamptz,
  session_ids text[] not null default '{}',
  clarity_user text, clarity_session text,
  ordered_at timestamptz
);
create unique index if not exists visitors_number_idx on visitors (number);
create index if not exists visitors_last_seen_idx on visitors (last_seen desc);
create index if not exists visitors_sessions_idx on visitors using gin (session_ids);
alter table visitors enable row level security;   -- no policies: only the server key reads or writes

-- One call per beacon: creates or updates the visitor row. Called by /api/events together with the existing site_events insert.
create or replace function touch_visitor(
  p_visitor text, p_session text, p_type text, p_path text, p_referrer text, p_utm text, p_device text, p_city text,
  p_duration integer, p_action text, p_detail text, p_clarity_user text, p_clarity_session text
) returns void language plpgsql as $$
begin
  -- Existing visitor (the usual case). Updating first keeps visitor numbers 1, 2, 3 without gaps.
  update visitors v set
    last_seen = now(),
    pages = v.pages + case when p_type = 'view' and p_duration is null then 1 else 0 end,
    seconds = least(v.seconds + coalesce(p_duration, 0), 86400),
    -- "other" pages never replace a more useful last action
    last_action = case when p_action is not null and (p_action <> 'other' or v.last_action is null) then p_action else v.last_action end,
    last_action_detail = case when p_action is not null and (p_action <> 'other' or v.last_action is null) then p_detail else v.last_action_detail end,
    last_action_at = case when p_action is not null and (p_action <> 'other' or v.last_action is null) then now() else v.last_action_at end,
    first_cart_at = coalesce(v.first_cart_at, case when p_type = 'cart' then now() end),
    checkout_at = coalesce(v.checkout_at, case when p_type = 'checkout' then now() end),
    landing_path = coalesce(v.landing_path, case when p_duration is null and p_type = 'view' then p_path end),
    utm_source = coalesce(v.utm_source, p_utm), referrer = coalesce(v.referrer, p_referrer), device = coalesce(v.device, p_device), city = coalesce(v.city, p_city),
    session_ids = case
      when p_session is null or p_session = any(v.session_ids) then v.session_ids
      else (v.session_ids || p_session)[greatest(1, cardinality(v.session_ids || p_session) - 29):cardinality(v.session_ids || p_session)]
    end,
    clarity_user = coalesce(p_clarity_user, v.clarity_user), clarity_session = coalesce(p_clarity_session, v.clarity_session)
  where v.visitor_id = p_visitor;
  if found then return; end if;

  insert into visitors (visitor_id, landing_path, utm_source, referrer, device, city, pages, seconds, last_action, last_action_detail, last_action_at,
                        first_cart_at, checkout_at, session_ids, clarity_user, clarity_session)
  values (p_visitor, case when p_duration is null and p_type = 'view' then p_path end, p_utm, p_referrer, p_device, p_city,
          case when p_type = 'view' and p_duration is null then 1 else 0 end, coalesce(p_duration, 0),
          p_action, p_detail, case when p_action is not null then now() end,
          case when p_type = 'cart' then now() end, case when p_type = 'checkout' then now() end,
          case when p_session is null then '{}'::text[] else array[p_session] end, p_clarity_user, p_clarity_session)
  on conflict (visitor_id) do nothing;
end $$;

-- When an order is confirmed, the visitor who placed it is marked (no change to the checkout code).
create or replace function mark_visitor_ordered() returns trigger language plpgsql as $$
begin
  if new.session_id is not null and new.status <> 'pending_payment' and (tg_op = 'INSERT' or old.status = 'pending_payment') then
    update visitors set ordered_at = coalesce(ordered_at, now()), last_action = 'purchase', last_action_detail = null, last_action_at = now()
      where session_ids @> array[new.session_id];
  end if;
  return new;
end $$;
drop trigger if exists orders_mark_visitor on orders;
create trigger orders_mark_visitor after insert or update of status on orders for each row execute function mark_visitor_ordered();


-- WhatsApp notifications, order edits, cart recovery (migration 011)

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
    items = p_items, subtotal = (p_patch->>'subtotal')::int, discount_code = nullif(p_patch->>'discount_code', ''), discount_amount = (p_patch->>'discount_amount')::int, bundle_discount = coalesce((p_patch->>'bundle_discount')::int, 0),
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

-- Added by migrations 014, 015 and 017 (a fresh install can run the migrations after this file; they are safe to repeat).
alter table orders add column if not exists customer_order_no int not null default 1;
alter table orders add column if not exists repeat_order boolean not null default false;
alter table orders add column if not exists rto_reason text;
alter table orders add column if not exists rto_at timestamptz;
alter table orders add column if not exists risk_verdict text check (risk_verdict is null or risk_verdict in ('normal','risky'));
alter table orders add column if not exists risk_score integer;
alter table orders add column if not exists risk_reasons jsonb not null default '[]'::jsonb;
alter table orders add column if not exists risk_mode text;
alter table orders add column if not exists token_required boolean not null default false;
alter table orders add column if not exists token_amount integer not null default 0;
alter table orders add column if not exists token_refund_due boolean not null default false;
alter table orders add column if not exists ip_hash text;
alter table orders add column if not exists address_key text;
create table if not exists checkout_risk (session_id text primary key, visitor_id text, opened_at timestamptz, name text, phone text, email text, verdict text check (verdict is null or verdict in ('normal','risky')), score integer, reasons jsonb not null default '[]'::jsonb, signals jsonb not null default '{}'::jsonb, mode text, address_known boolean not null default false, token_shown boolean not null default false, token_amount integer not null default 0, order_id uuid, order_number text, total integer, ip_hash text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table checkout_risk enable row level security;
create table if not exists risk_flags (phone text primary key, flag text not null check (flag in ('trusted','always_token')), set_by text, created_at timestamptz not null default now());
alter table risk_flags enable row level security;
alter table orders add column if not exists risk_version smallint;
alter table checkout_risk add column if not exists risk_version smallint;
alter table orders add column if not exists cod_pin_available boolean;
alter table orders add column if not exists cod_pin_source text;
alter table checkout_risk add column if not exists cod_available boolean;
alter table checkout_risk add column if not exists cod_source text;
create table if not exists pin_cod_cache (pin text primary key, available boolean not null, source text, checked_at timestamptz not null default now());
alter table pin_cod_cache enable row level security;
alter table discounts add column if not exists safe_bundle boolean not null default false;
create index if not exists site_events_session_idx on site_events (session_id, created_at) where session_id is not null;
create index if not exists orders_phone_created_idx on orders (phone, created_at desc);
