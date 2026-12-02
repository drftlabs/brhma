-- Address verification: where the address came from, where it was pinned, and what the server check found.
-- Run after 001 to 007. Safe to run again. Existing orders and stock are not touched.
alter table orders add column if not exists latitude double precision;
alter table orders add column if not exists longitude double precision;
alter table orders add column if not exists address_source text;
alter table orders add column if not exists google_pin text;
alter table orders add column if not exists address_check_result text;
alter table orders add column if not exists address_check_reasons jsonb not null default '[]'::jsonb;
alter table orders add column if not exists address_confirm_sent_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'orders_address_source_check') then
    alter table orders add constraint orders_address_source_check check (address_source is null or address_source in ('gps','google','typed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_address_check_result_check') then
    alter table orders add constraint orders_address_check_result_check check (address_check_result is null or address_check_result in ('pass','flag'));
  end if;
end $$;

-- Quick list of orders that need a look.
create index if not exists orders_address_flag_idx on orders (created_at desc) where address_check_result = 'flag';

-- The "not serviceable" list, the "COD off" list and "Require prepaid when address is flagged" live in the
-- existing site_settings row 'commerce'. Missing keys fall back to empty / off in code, so nothing to insert.
-- There is no saved-address table in this shop (addresses are kept on orders), so the columns above are the only change.
-- Grants: orders already has its grants from 005; new columns inherit them.
