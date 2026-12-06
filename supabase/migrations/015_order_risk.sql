-- Order risk: a verdict per checkout and order, the Rs 99 advance token, RTO and Refused outcomes, trusted or always-token phones.
-- Run after 001 to 014. Safe to run twice. Run 005_grants.sql again afterwards if the server reports "permission denied" on a new table.

-- 1) Two new outcomes for orders that ship and do not stay with the customer.
alter table orders drop constraint if exists orders_status_check;
alter table orders add constraint orders_status_check check (status in ('pending_payment','paid','processing','shipped','delivered','cancelled','refunded','rto','refused'));
alter table orders add column if not exists rto_reason text;
alter table orders add column if not exists rto_at timestamptz;

-- 2) What the risk check decided for the order, and the advance token.
alter table orders add column if not exists risk_verdict text check (risk_verdict is null or risk_verdict in ('normal','risky'));
alter table orders add column if not exists risk_score integer;
alter table orders add column if not exists risk_reasons jsonb not null default '[]'::jsonb;
alter table orders add column if not exists risk_mode text;
alter table orders add column if not exists token_required boolean not null default false;
alter table orders add column if not exists token_amount integer not null default 0;
alter table orders add column if not exists token_refund_due boolean not null default false;
alter table orders add column if not exists ip_hash text;          -- salted hash only, never the address itself
alter table orders add column if not exists address_key text;      -- the address squashed to letters and digits, to spot the same address
create index if not exists orders_address_key_idx on orders (address_key) where address_key is not null;
create index if not exists orders_ip_hash_idx on orders (ip_hash, created_at desc) where ip_hash is not null;
create index if not exists orders_risk_idx on orders (created_at desc) where risk_verdict is not null;
update orders set address_key = lower(regexp_replace(coalesce(address, '') || coalesce(pincode, ''), '[^a-zA-Z0-9]', '', 'g')) where address_key is null;

-- 3) One row per checkout: when it opened, what the check found, whether the token was shown.
create table if not exists checkout_risk (
  session_id text primary key,
  visitor_id text,
  opened_at timestamptz,
  name text, phone text, email text,
  verdict text check (verdict is null or verdict in ('normal','risky')),
  score integer,
  reasons jsonb not null default '[]'::jsonb,
  signals jsonb not null default '{}'::jsonb,
  mode text,
  address_known boolean not null default false,
  token_shown boolean not null default false,
  token_amount integer not null default 0,
  order_id uuid,
  order_number text,
  total integer,
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists checkout_risk_shown_idx on checkout_risk (updated_at desc) where token_shown or verdict = 'risky';
create index if not exists checkout_risk_order_idx on checkout_risk (order_id);
alter table checkout_risk enable row level security;   -- no policies: only the server key reads or writes

-- 4) Phones the owner marked by hand.
create table if not exists risk_flags (
  phone text primary key,
  flag text not null check (flag in ('trusted','always_token')),
  set_by text,
  created_at timestamptz not null default now()
);
alter table risk_flags enable row level security;

grant select, insert, update, delete on checkout_risk, risk_flags to service_role;
