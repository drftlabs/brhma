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
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','processing','shipped','delivered','cancelled','refunded')),
  stage text not null default 'placed' check (stage in ('placed','confirmed','packed','shipped','out_for_delivery','delivered')),
  stage_times jsonb not null default '{}'::jsonb,
  razorpay_order_id text unique, razorpay_payment_id text,
  courier text, tracking_number text, tracking_url text,
  phone_verified boolean not null default false, notes text, session_id text,
  stock_deducted boolean not null default false, cod_collected_at timestamptz, refunded_at timestamptz,
  cancelled_at timestamptz, cancel_reason text,
  latitude double precision, longitude double precision, address_source text check (address_source is null or address_source in ('gps','google','typed')), google_pin text,
  address_check_result text check (address_check_result is null or address_check_result in ('pass','flag')), address_check_reasons jsonb not null default '[]'::jsonb, address_confirm_sent_at timestamptz,
  prepaid_discount integer not null default 0,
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

