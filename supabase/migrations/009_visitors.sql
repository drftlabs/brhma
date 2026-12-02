-- Visitors: one small row per visitor. No recordings, no event stream, no personal details are stored here.
-- Names are found at read time from orders and abandoned checkouts, so a visitor row can be deleted on its own.
-- Run after 001 to 008. Safe to run twice.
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

-- Table permissions, as in 005 (new Supabase projects do not grant them automatically).
grant select, insert, update, delete on visitors to service_role;
grant execute on function touch_visitor(text, text, text, text, text, text, text, text, integer, text, text, text, text) to service_role;
