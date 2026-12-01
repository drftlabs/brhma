-- Adds waist size 38 to the five Drop 01 products in a database set up earlier. Safe to run more than once.
-- New stock is 0 (sold out) until you enter it in Admin > Inventory. Other sizes are not touched.
update products set sizes = sizes || '{"38":0}'::jsonb
where slug in ('orbit', 'slipstream', 'ember', 'tide', 'terrain') and not (sizes ? '38');
