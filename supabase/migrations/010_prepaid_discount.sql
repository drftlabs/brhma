-- Prepaid discount: how much an online-paid order was reduced by the admin "Discount for paying online" setting.
-- Safe to run twice. Existing orders get 0.
alter table orders add column if not exists prepaid_discount integer not null default 0;
