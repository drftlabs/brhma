-- Order risk, second version: five yes/no rules replace the points system, plus cash on delivery by PIN.
-- Run after 001 to 016. Safe to run twice. Nothing is dropped: results saved by the points version stay readable and are marked "earlier rules".
-- Run 005_grants.sql again afterwards if the server reports "permission denied" on the new table.

-- 1) Which version of the rules produced a saved result (1 = the earlier points rules, 2 = these rules).
alter table orders add column if not exists risk_version smallint;
alter table checkout_risk add column if not exists risk_version smallint;
update orders set risk_version = 1 where risk_verdict is not null and risk_version is null;
update checkout_risk set risk_version = 1 where verdict is not null and risk_version is null;

-- 2) What the cash on delivery check said for the PIN of each order and checkout, and which source said it.
alter table orders add column if not exists cod_pin_available boolean;
alter table orders add column if not exists cod_pin_source text;        -- admin_list | shadowfax | shadowfax_cache | shadowfax_stale_cache | none
alter table checkout_risk add column if not exists cod_available boolean;
alter table checkout_risk add column if not exists cod_source text;

-- 3) The answer for each PIN, remembered so the courier is not asked on every checkout (24 hours by default, a setting).
create table if not exists pin_cod_cache (
  pin text primary key,
  available boolean not null,
  source text,
  checked_at timestamptz not null default now()
);
alter table pin_cod_cache enable row level security;   -- no policies: only the server key reads or writes

-- 4) A combo code that counts as a safe bundle (its pieces are not counted as "several units").
alter table discounts add column if not exists safe_bundle boolean not null default false;

-- 5) Speed for the new lookups: the start of a visit (rule 3), orders by phone (rule 1).
create index if not exists site_events_session_idx on site_events (session_id, created_at) where session_id is not null;
create index if not exists orders_phone_created_idx on orders (phone, created_at desc);

-- 6) The earlier points settings are no longer used. Mode and token amount keep their saved values.
update site_settings set value = value - array['risk_threshold','risk_repeat_days','risk_far_km','risk_fast_seconds','risk_night_start','risk_night_end','risk_ip_orders','risk_ip_hours','risk_trust_skip','risk_generic_words','risk_disposable_domains','risk_pts_repeat','risk_pts_failure','risk_pts_landmark','risk_pts_far','risk_pts_fast','risk_pts_night','risk_pts_sizes','risk_pts_junk','risk_pts_ip','risk_pts_sameaddr','risk_pts_soft']
  where key = 'commerce';

grant select, insert, update, delete on pin_cod_cache to service_role;
