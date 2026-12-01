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
