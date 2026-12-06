// Settings for the order risk check. Kept in their own file so settings code does not pull in the checker.
export const RISK_DEFAULTS = {
  risk_mode: 'on',                 // off | shadow | on
  risk_token_amount: 99,           // rupees paid online now for a Risky cash on delivery order
  risk_threshold: 40,              // points at which an order is Risky
  risk_repeat_days: 14,            // rule a and j look back this many days
  risk_far_km: 200,                // rule d
  risk_fast_seconds: 20,           // rule e
  risk_night_start: 0, risk_night_end: 5, // rule f, hours in India time: from start up to (not including) end
  risk_ip_orders: 3, risk_ip_hours: 24,   // rule i, counting the order being placed
  risk_pts_repeat: 100, risk_pts_failure: 100, risk_pts_landmark: 100, risk_pts_far: 100, risk_pts_fast: 100,
  risk_pts_night: 25, risk_pts_sizes: 30, risk_pts_junk: 40, risk_pts_ip: 40, risk_pts_sameaddr: 40, risk_pts_soft: 15,
  risk_trust_skip: true,           // customers with a delivered order and no RTO or refusal skip rules a, c to k
  risk_generic_words: 'na, none, no, near, nearby, home, house, same, test',
  risk_disposable_domains: 'mailinator.com, guerrillamail.com, 10minutemail.com, tempmail.com, temp-mail.org, yopmail.com, trashmail.com, sharklasers.com, getnada.com, dispostable.com, maildrop.cc, throwawaymail.com, fakeinbox.com, mohmal.com, mintemail.com, tempail.com',
};
