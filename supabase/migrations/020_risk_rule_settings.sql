-- Order risk is now set rule by rule in Admin > Settings > Order risk rules ("Mark Risky" and "Ask token" per rule).
-- 1. Turn the checks on again (the earlier "record only" setting would have ignored every Ask token tick).
-- 2. Remove three old on/off settings that the per-rule boxes replace. Everything else you saved is kept.
update site_settings set value = jsonb_set(value, '{risk_mode}', '"on"'::jsonb) where key = 'commerce';
update site_settings set value = value - 'risk_typed_address' - 'risk_address_quality' - 'risk_cod_unknown_risky' where key = 'commerce';
