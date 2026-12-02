# Clarity + Visitors + prepaid discount update (includes the address update)
This single zip contains everything: address auto-fill/verification, COD-only-for-listed-PINs, Microsoft Clarity, Visitors tab, prepaid discount.

## 1. SQL (Supabase > SQL Editor, in order; each is safe to run twice)
supabase/migrations/008 (address, if not run yet), 009_visitors.sql, 010_prepaid_discount.sql.

## 2. Settings to fill (Admin > Settings)
Clarity Project ID; optional Recordings page address; prepaid discount (₹ or %, minimum order); COD free shipping; GOOGLE_MAPS_API_KEY env var in Vercel (address update).
In Clarity itself: Settings > Masking > Relaxed. Staff roles need the "Visitors" permission.

## 3. What it does
Script loads async after the page is idle; skipped for /admin, staff browsers, bots. We send Clarity only our random visitor id, session id and short tags (last_action, order number). No name, phone, email or address. Password, OTP and payment fields are masked; order summary and customer fields carry unmask attributes. Visitors tab: one row per visitor, filters, search, CSV, pagination. Order page and Abandoned checkouts show the visitor timeline and a Watch recording link. Privacy policy has the Clarity line.
Page weight: home page First Load JS 140 kB before, 141 kB after (Clarity's own script not measurable offline). Public pages stay static (ISR).
Behaviour changes: checkout now records a "checkout" event on opening checkout (funnel counts rise). Clarity ids reach our server on the leave-page beacon (visits of 5s or more).

## 4. Verified vs docs
Verified here (production build, 71 unit tests, headless Chromium at 390/1280 px with stand-ins): script request with project id, identify/set/metadata calls, no personal data in any call, skipped for staff/bots/admin, ids on one existing beacon, no extra requests on scroll/click, Visitors/order/abandoned screens, SQL run twice on PG16.
From Clarity docs, not proven: Clarity masks typed input values in every mode (cannot be customised), so you will not see typed names/phones in videos. No documented link to one recording exists, so Watch recording opens Clarity and copies the visitor id (filter Custom ID).
## 5. NOT tested
Real recordings arriving in Clarity, a real order, real phones/Safari, ad blockers, the Clarity metadata call against the real script, that Razorpay's window is not recorded (it is a separate window by design).
