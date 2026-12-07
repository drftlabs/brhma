-- Order risk is paused as a payment rule: orders are still marked Normal or Risky for the team, but customers are never asked for a token.
-- This sets the saved mode to "shadow" (shown in Admin > Settings as "Flag only"). Switch it back to On there when you want the token again.
update site_settings set value = jsonb_set(value, '{risk_mode}', '"shadow"'::jsonb) where key = 'commerce';
