-- Admin tools: bulk stock updates and dashboard traffic totals. Run after 001 to 005. Safe to run again.

-- Applies many stock changes at once. Either every change is checked against the live number while the
-- product row is locked, or it is skipped, so a sale made meanwhile is never overwritten.
-- p_changes: [{"id":uuid,"size":"32","expected":4 | null (size must not exist yet),"value":10}]
create or replace function bulk_set_stock(p_changes jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb; s jsonb; v_size text; v_now int; v_expected int; v_value int; applied int := 0; skipped jsonb := '[]'::jsonb;
begin
  -- Lock products in one fixed order so two uploads cannot deadlock each other.
  perform 1 from products where id in (select (e->>'id')::uuid from jsonb_array_elements(p_changes) e) order by id for update;
  for c in select * from jsonb_array_elements(p_changes) loop
    v_size := c->>'size'; v_expected := (c->>'expected')::int; v_value := (c->>'value')::int;
    select sizes into s from products where id = (c->>'id')::uuid;
    v_now := (s->>v_size)::int;
    if s is null or v_value is null or v_value < 0 or v_now is distinct from v_expected then
      skipped := skipped || jsonb_build_array(c || jsonb_build_object('now', v_now));
    else
      update products set sizes = jsonb_set(sizes, array[v_size], to_jsonb(v_value), true) where id = (c->>'id')::uuid;
      applied := applied + 1;
    end if;
  end loop;
  return jsonb_build_object('applied', applied, 'skipped', skipped);
end $$;

-- Visit and funnel totals for the dashboard, worked out inside the database. India time throughout.
-- p_hour_from / p_hour_to keep only those hours of each day (0-23, may wrap past midnight).
-- p_days keeps only those weekdays (1 = Monday ... 7 = Sunday). p_bucket: hour, day, week or month.
create or replace function dashboard_traffic(p_from timestamptz, p_to timestamptz, p_bucket text, p_hour_from int default 0, p_hour_to int default 23, p_days int[] default '{1,2,3,4,5,6,7}')
returns jsonb language sql stable security definer set search_path = public as $$
with ev as (
  select id, session_id, visitor_id, type, referrer, utm_source, device, duration, created_at, created_at at time zone 'Asia/Kolkata' as local
  from site_events
  where created_at >= p_from and created_at < p_to
    and extract(isodow from created_at at time zone 'Asia/Kolkata')::int = any(p_days)
    and case when p_hour_from <= p_hour_to then extract(hour from created_at at time zone 'Asia/Kolkata') between p_hour_from and p_hour_to
             else extract(hour from created_at at time zone 'Asia/Kolkata') >= p_hour_from or extract(hour from created_at at time zone 'Asia/Kolkata') <= p_hour_to end
),
views as (select * from ev where type = 'view' and duration is null),
-- "Re-checkout": a person who opened checkout again at least 2 minutes after the first time in this period.
back as (select coalesce(visitor_id, session_id) as who from ev where type = 'checkout' group by 1 having max(created_at) - min(created_at) >= interval '2 minutes'),
first_view as (
  select distinct on (session_id) session_id,
    coalesce(nullif(utm_source, ''), nullif(regexp_replace(coalesce(substring(referrer from '^[a-z-]+://([^/:?#]+)'), ''), '^www\.', ''), ''), 'Direct') as source,
    coalesce(device, 'unknown') as device
  from views order by session_id, id
),
flags as (select session_id, bool_or(type = 'cart') as cart, bool_or(type = 'checkout') as checkout from ev group by session_id),
ordered as (select distinct session_id from orders where session_id is not null and created_at >= p_from and created_at < p_to),
per_session as (select f.session_id, f.source, f.device, g.cart, g.checkout, o.session_id is not null as ordered
  from first_view f join flags g on g.session_id = f.session_id left join ordered o on o.session_id = f.session_id),
buckets as (
  select to_char(date_trunc(case when p_bucket in ('hour','day','week','month') then p_bucket else 'day' end, local), 'YYYY-MM-DD"T"HH24:MI') as k,
    count(distinct session_id) filter (where type = 'view' and duration is null) as visits,
    count(distinct session_id) filter (where type = 'cart') as carts,
    count(distinct session_id) filter (where type = 'checkout') as checkouts
  from ev group by 1
)
select jsonb_build_object(
  'visits', (select count(distinct session_id) from views),
  'visitors', (select count(distinct visitor_id) from views),
  'views', (select count(*) from views),
  'carts', (select count(distinct session_id) from ev where type = 'cart'),
  'checkouts', (select count(distinct session_id) from ev where type = 'checkout'),
  'recheckouts', (select count(*) from back),
  'seconds', coalesce((select sum(duration) from ev where type = 'view' and duration is not null) / nullif((select count(distinct session_id) from views), 0), 0),
  'buckets', coalesce((select jsonb_agg(to_jsonb(b) order by b.k) from buckets b), '[]'::jsonb),
  'sources', coalesce((select jsonb_agg(to_jsonb(x)) from (select source as name, count(*) as visits, count(*) filter (where cart) as carts, count(*) filter (where checkout) as checkouts, array_agg(session_id) filter (where ordered) as buying from per_session group by source order by count(*) desc limit 12) x), '[]'::jsonb),
  'devices', coalesce((select jsonb_agg(to_jsonb(x)) from (select device as name, count(*) as visits, count(*) filter (where cart) as carts, count(*) filter (where checkout) as checkouts, array_agg(session_id) filter (where ordered) as buying from per_session group by device order by count(*) desc) x), '[]'::jsonb)
)
$$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('bulk_set_stock','dashboard_traffic')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
