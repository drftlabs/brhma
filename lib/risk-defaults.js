// Settings for the order risk check. Kept in their own file so settings code does not pull in the checker.
// Names that meant something else in the earlier points version (risk_far_km, risk_fast_seconds, risk_repeat_days ...) are not reused, so old saved values cannot leak into the new rules.
export const RISK_DEFAULTS = {
  risk_mode: 'shadow',              // off | shadow (flag only, customers never asked for a token) | on (Risky COD customers pay the token)
  risk_token_amount: 99,            // rupees paid online now for a Risky cash on delivery order
  risk_clear_delivered: true,       // rule 1 and 2: a delivered earlier order for the same phone or email clears them
  risk_ip_days: 14,                 // rule 2: an order from the same IP within this many days
  risk_checkout_seconds: 30,        // rule 3: checkout opened in less than this many seconds after landing
  risk_ignore_direct_checkout: true, // rule 3: a visit that began on the checkout page itself (a reminder link) is not timed
  risk_gps_km: 20,                  // rule 4: pinned GPS point further than this from the PIN (only when the customer used "Use current location")
  risk_gps_add_reach: false,        // rule 4: add the PIN's own spread to the distance (large rural PINs)
  risk_typed_address: true,         // rule 5: the area was typed instead of chosen from Google suggestions (or the PIN was changed after a Google fill)
  risk_address_quality: true,       // rules 6 to 8: house number without a digit, landmark or area that does not look like a real name
  risk_units: 2,                    // rule 9: this many units outside a bundle make the checkout Risky
  risk_cod_cache_hours: 24,         // how long a PIN's cash on delivery answer is remembered
  risk_cod_unknown_risky: true,     // no answer at all for the PIN: COD stays available but the checkout is Risky
};
export const OLD_RISK_KEYS = ['risk_threshold', 'risk_repeat_days', 'risk_far_km', 'risk_fast_seconds', 'risk_night_start', 'risk_night_end', 'risk_ip_orders', 'risk_ip_hours', 'risk_trust_skip', 'risk_generic_words', 'risk_disposable_domains',
  'risk_pts_repeat', 'risk_pts_failure', 'risk_pts_landmark', 'risk_pts_far', 'risk_pts_fast', 'risk_pts_night', 'risk_pts_sizes', 'risk_pts_junk', 'risk_pts_ip', 'risk_pts_sameaddr', 'risk_pts_soft'];
