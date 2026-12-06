# RISK_UPDATE_NOTE: order risk score and the advance for cash on delivery

**Apply this on top of:** `brhma-update-repeat-orders-6dec.zip` (all earlier zips applied). Then run migration `015_order_risk.sql` and deploy.
Prices, tax, Razorpay verification, the COD WhatsApp code, product pages and the Meta Pixel events are unchanged.

## Step 0: what already existed (reused, not duplicated)
- **Statuses:** pending_payment, paid, processing, shipped, delivered, cancelled, refunded. There was **no RTO or Refused**, so both were added (status values `rto` and `refused`, with a reason field and a time).
- **Part-paid COD:** the setting "COD upfront %" already made a COD order pay a share online first (`due_now`, balance on delivery, Razorpay for the part). The advance reuses exactly this flow, with a fixed amount instead of a percentage. `computeTotals` has one new input (`tokenAmount`) that only the server fills in.
- **Prepaid discount and COD charge:** existing settings (`prepaid_discount_*`, `cod_fee`). The "You save" line on the Pay online card is the server's real prepaid discount for that cart (minimum order respected). It is hidden when no discount applies.
- **Address check:** `lib/address-check.js` already blocks a missing or junk landmark (kept as it was). The risk rules only add the generic-word and under-4-characters cases, and count its existing soft flags (rule k).
- **Visitor tracking:** the `visitors` table holds a visitor id, session ids and the first time checkout was opened. It stores **no IP** and only the first checkout time ever, so it could not serve rules e and i. A small `checkout_risk` table was added (opened time per checkout, hashed IP on the order).
- **Abandoned checkouts:** the `checkouts` table. The verdict is stored per checkout session and joined on the Abandoned page.
- **Migration number:** the highest was 014 (repeat orders), so this is **015**. The earlier "repeat order" marker (2nd order from a customer, any time, call centre to check) is still there and separate from rule a (another order in the last 14 days).

## SQL to run
`supabase/migrations/015_order_risk.sql` in the Supabase SQL editor (safe to run twice). It adds the RTO and Refused statuses, the risk columns on orders, the `checkout_risk` and `risk_flags` tables and fills the address key of old orders. `supabase/schema.sql` is updated too. If the server later says "permission denied for table", run `005_grants.sql` again.

## What was built
1. **`lib/order-risk.js`** (pure, tested): rules a to k, Trusted customers, manual marks, verdict, score and plain-word reasons.
2. **Risk quote:** `POST /api/checkout/risk-quote` (never cached, 60 per 10 minutes per IP). Called once phone, email and address are valid, and again when they, the bag, the code or the payment choice change. It returns only `advance` and the COD totals. **No reasons, score or the word risky ever reach the browser.**
3. **Authoritative check:** `POST /api/checkout/create` runs the same module again. COD totals always come from the server, so a Risky order can only be placed with the advance. If the browser expected a different amount (for example a tampered page that never showed the advance) the order is refused with 409 and "An advance of Rs 99 is needed for cash on delivery on this order. It is adjusted in your total." and the screen updates.
4. **Checkout:** two radio-style cards. Pay online is pre-selected, with the real saving and total. Cash on delivery shows the COD charge and the total. If the server says an advance is needed and COD is selected, the card says: "An advance of Rs 99 is needed ... Pay Rs 99 now and Rs Z on delivery." The button becomes "Pay Rs 99 now". The order is a COD order only after the Rs 99 is paid and verified (existing Razorpay verify and webhook).
5. **Admin:** Orders list (Risk column, "Risky orders only" filter, token paid/not paid, token refund due); order page (verdict, score, plain reasons, token state, balance due, "Token paid, order confirmed", Trusted and Always-token buttons, RTO and Refused actions with a reason); customer profile (same buttons); Abandoned (verdict, reasons, "Token asked, not paid"); new tab **Risky checkouts** (permission `risk`) with the table, filters, search, paging, CSV and the **Risk report** (Normal against Risky: share prepaid, token paid, delivered, RTO or refused).
6. **Cancelling** a token-paid order before it ships marks **Token refund due** on the order and in the tab. No automatic refund. "Mark refunded" clears it.
7. **Settings > Order risk:** every value below.

## Settings and defaults (Admin > Settings > Order risk)
| Setting | Default |
|---|---|
| Mode (Off / Shadow / On) | **On** |
| Advance token | Rs 99 |
| Risky at score | 40 |
| a. Repeat order (same phone or email, last N days) | 100 points, 14 days |
| b. Earlier RTO or refusal (phone, email or address) | 100 |
| c. Weak landmark (under 4 characters or only generic words) | 100; words: na, none, no, near, nearby, home, house, same, test |
| d. Pin 200 km or more from the PIN code | 100, 200 km |
| e. Checkout filled in under N seconds | 100, 20 s |
| f. Late night, India time 00:00 to 04:59 | 25 |
| g. Same item in two or more sizes | 30 |
| h. Junk name or email, throwaway domains | 40 (domain list editable) |
| i. N orders from one hashed IP in 24 h (the new order counts) | 40, 3 orders |
| j. Same address, different phone, last 14 days | 40 |
| k. Each address-check soft flag | 15 |
| Trusted customers skip rules a, c to k | On |

Shadow mode scores and records everything and changes nothing for customers. Off does no checks.

**Trusted:** the phone or email has a delivered order (marked in admin) and no RTO or refusal, or staff marked the phone Trusted. Rule b always still applies. **Always-token** (staff mark) makes every order from that phone Risky, even if otherwise trusted.

## Signals that can be unavailable (the rule is skipped, and the reasons list says so)
- **e. Fast fill:** needs the time the checkout opened, recorded by the first price quote of each checkout page. Missing if that call never happened. Skipped, not guessed.
- **i. IP:** the IP comes from the host headers (`x-real-ip` or `x-forwarded-for`). Locally, or if a host hides it, rule i is skipped. Only a salted hash is stored (`RISK_IP_SALT`, falling back to the server key; set a fixed `RISK_IP_SALT` in Vercel so hashes stay stable).
- **d. Far address:** only when the customer used the location button or a Google suggestion. Typed addresses have no pin.
- **Abandoned checkouts** are scored on contact details only (no address rules) until the person reaches the address step. Orders placed without a session id do not appear in the Risky checkouts tab (they still carry their verdict).
- Orders from before this update have no IP hash, so they never count towards rule i.

## COD WhatsApp code: redundant when the token is paid?
For a Risky order the code step is **already skipped**, because it is a part-paid COD order (the existing behaviour for COD upfront). The customer's online payment replaces it. It is **not** a replacement for confirming the phone number is theirs: Razorpay does not confirm the phone. Normal COD orders still get the code exactly as before. You can decide to ask for the code on token orders too.

## Policy text
- **Privacy line (added to the built-in policy):** "A scrambled (salted, hashed) form of your network address (IP address), your order details and your order history with us, used to check orders for fraud and repeat patterns. We do not store the raw IP address for this."
- **Terms text for the token (added to the built-in Terms, COD section). NEEDS A LAWYER'S REVIEW:** "On some orders we ask for a small advance (shown at checkout, currently Rs 99) to offer cash on delivery. It is paid online, deducted from your total, and the balance is paid on delivery. If we cancel the order before dispatch, the advance is refunded. If the order is refused or not accepted at delivery after dispatch, the advance is kept to cover shipping and handling costs."
- **If you edited these pages in Admin > Legal pages, the stored text was NOT overwritten.** Paste both lines above into the Privacy policy (data we collect) and the Terms (cash on delivery) yourself.

## Tests
`npm test`: 128 passing (24 new): every rule alone and combined; Trusted and manual marks; rule b overriding trust; repeat at 13.9 and 14.1 days; fast fill at 19 and 21 seconds; 199 and 200 km; late night at 23:59, 00:00, 04:59 and 05:00 India time; several sizes; junk names and emails; IP hashing; the server refusing COD without the advance (including a tampered browser that sends nothing); Normal COD unchanged; prepaid unaffected; the saving equals the real discount; Shadow and Off change nothing; settings validation; RTO and Refused actions; the report. `next build` passes.
Checked in headless Chromium at 390 and 1280 px with stand-in server answers for Normal and Risky: both cards, the advance text, the button, the amounts sent on order creation (expected due Rs 99), no risk words on the page. The admin screens (Risky checkouts, order page, Abandoned, Settings) were rendered at both sizes with sample data and show no errors.

## NOT tested
- A real Razorpay payment of the Rs 99 token (and the webhook path for it).
- Real orders against the live Supabase database, the migration on your database, and the history queries (repeat, past failure, IP, same address) against real data. They run only against a database; the logic around them is tested with sample inputs.
- Real phones, Safari and other browsers. Real GPS locations.
- The admin sign-in, the new `risk` permission for staff roles (owners get it automatically; give other staff the new "Risky checkouts" permission under Settings > Team), and the CSV download in a real browser.
- The WhatsApp code and the other messages (untouched).

## Decisions for the owner
1. **Token refund terms:** refund if we cancel before dispatch; keep it if delivery is refused after dispatch. Needs a lawyer. Also decide who does the refund by hand (nothing is automatic).
2. **Point values and the threshold (40):** the defaults are a starting point. Run **Shadow** for a week first if you want to see the Risky checkouts tab and the Risk report before customers are asked.
3. **Trusted customers skip rules:** on by default. Turn it off if you prefer every order to be checked.
4. **Later:** hide cash on delivery completely for the worst orders (for example an earlier RTO plus a junk name), or ask for a larger advance as the score grows. Not done here, as you asked for nothing to be hidden or blocked in this version.
