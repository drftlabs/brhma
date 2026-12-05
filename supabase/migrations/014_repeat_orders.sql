-- Repeat orders: the 2nd and later order from the same customer (same email or phone) is marked for the call centre.
alter table orders add column if not exists customer_order_no int not null default 1;
alter table orders add column if not exists repeat_order boolean not null default false;
create index if not exists orders_email_lower_idx on orders (lower(email));
create index if not exists orders_phone_idx on orders (phone);
create index if not exists orders_repeat_idx on orders (created_at desc) where repeat_order;

-- Backfill: number each customer's confirmed orders by date (customer = email, else phone).
with n as (
  select id, row_number() over (partition by coalesce(nullif(lower(email), ''), phone) order by created_at, id) as rn
  from orders where status <> 'pending_payment'
)
update orders o set customer_order_no = n.rn, repeat_order = n.rn > 1 from n where o.id = n.id and (o.customer_order_no <> n.rn or o.repeat_order <> (n.rn > 1));
