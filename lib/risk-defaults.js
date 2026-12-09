// Settings for the order risk check. Kept in their own file so settings code does not pull in the checker.
// Names that meant something else in the earlier points version (risk_far_km, risk_fast_seconds, risk_repeat_days ...) are not reused, so old saved values cannot leak into the new rules.
export const RISK_DEFAULTS = {
  risk_mode: 'on',                  // off | shadow (mark orders, nobody is asked for a token) | on (rules ticked "Ask token" ask a COD customer for the token)
  risk_token_amount: 99,            // rupees paid online now by a COD customer whose order matches a rule ticked "Ask token"
  risk_clear_delivered: true,       // rule 1 and 2: a delivered earlier order for the same phone or email clears them
  risk_ip_days: 14,                 // rule 2: an order from the same IP within this many days
  risk_checkout_seconds: 30,        // rule 3: checkout opened in less than this many seconds after landing
  risk_ignore_direct_checkout: true, // rule 3: a visit that began on the checkout page itself (a reminder link) is not timed
  risk_gps_km: 20,                  // rule 4: pinned GPS point further than this from the PIN (only when the customer used "Use current location")
  risk_gps_add_reach: false,        // rule 4: add the PIN's own spread to the distance (large rural PINs)
  risk_duplicate_days: 30,          // duplicate order: the same items as an earlier undelivered order of the same phone or email within this many days
  risk_high_value_amount: 5000,     // high value: order value (after discounts, before shipping and COD charge) above this many rupees; 0 = off
  risk_units: 2,                    // rule 9: this many units outside a bundle make the checkout Risky
  risk_cod_cache_hours: 24,         // how long a PIN's cash on delivery answer is remembered
};
// Per rule: "flag" marks the order Risky (for the team to call), "token" also asks a cash on delivery customer for the token. A rule with neither ticked is off.
// Ticking token always means flag too. Defaults: every rule flags; only duplicate order and high value ask for the token.
export const RULE_CODES = ['last_order', 'ip_reuse', 'fast', 'gps_far', 'typed_address', 'house_incomplete', 'landmark_odd', 'area_odd', 'units', 'duplicate_order', 'high_value', 'cod_unknown'];
for (const c of RULE_CODES) { RISK_DEFAULTS['risk_flag_' + c] = true; RISK_DEFAULTS['risk_token_' + c] = c === 'duplicate_order' || c === 'high_value'; }
export const OLD_RISK_KEYS = ['risk_threshold', 'risk_repeat_days', 'risk_far_km', 'risk_fast_seconds', 'risk_night_start', 'risk_night_end', 'risk_ip_orders', 'risk_ip_hours', 'risk_trust_skip', 'risk_generic_words', 'risk_disposable_domains',
  'risk_pts_repeat', 'risk_pts_failure', 'risk_pts_landmark', 'risk_pts_far', 'risk_pts_fast', 'risk_pts_night', 'risk_pts_sizes', 'risk_pts_junk', 'risk_pts_ip', 'risk_pts_sameaddr', 'risk_pts_soft', 'risk_typed_address', 'risk_address_quality', 'risk_cod_unknown_risky'];
