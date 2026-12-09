# RISK_UPDATE_NOTE: order risk, version 2 (five yes/no rules) and cash on delivery by PIN

**Apply this on top of:** `brhma-update-oversized-tees-7dec-v2.zip` (which sits on `brhma-update-shadowfax-serviceability.zip` and `brhma-update-risk-checkout-6dec.zip`, all earlier zips applied). Then run migration `017_order_risk_rules.sql` and deploy.
This **replaces** the earlier points-based risk version (migration 015). Prices, tax, Razorpay verification, the COD WhatsApp message, product pages and the Meta Pixel events are unchanged. The address check (unknown PIN, missing or junk house/area/landmark, soft address flags for staff) is unchanged and is **not** a risk rule.

## STEP 0: what already existed (reused)
- **Order statuses:** pending_payment, paid, processing, shipped, delivered, cancelled, refunded, **rto and refused** (added by migration 015, with a reason field). A separate `stage` value tracks Confirmed / Packed / Out for delivery while status is paid, processing or shipped.
- **Part-paid COD:** the old "COD upfront %" setting already makes a COD order pay a share online first (`due_now`, balance on delivery, same Razorpay flow). The Rs 99 token reuses it unchanged.
- **Prepaid discount, COD charge:** `prepaid_discount_*`, `cod_fee` settings. The "You save Rs X" line is the real server discount for the cart (hidden when none applies).
- **Bundles and combo codes:** an element combo is a pair of bag lines with the same `bundle` id, kept by the server only when it is exactly one cargo jogger + its matching hoodie or tee, one of each. That marker is clear in the data. **Discount codes have no bundle marker**, so a new admin flag **"Counts as a safe bundle"** was added to each code (Admin > Discounts).
- **Visitor tracking:** `site_events` stores every page beacon with the session id and time (the first row of a session is the landing time); `checkout_risk.opened_at` is the checkout-open time (first price quote of the visit). Visitor id and session id already ride on every request.
- **IP:** read from `x-real-ip` / `x-forwarded-for` and stored only as a salted hash in `orders.ip_hash`.
- **Abandoned checkouts:** the `checkouts` table; the verdict is kept in `checkout_risk` per session.
- **COD PIN lists:** "COD off PINs" and "COD allowed PINs" in Settings (the allowed list, when filled, means COD only there).
- **Earlier risk version:** it **was already built** (migration 015), so this update removes its rules and migrates its data.

## The rules (module `lib/order-risk.js`, pure and tested)
A checkout is **Risky if any one rule fires**. No points, no threshold.
1. **Last order not delivered.** Same phone **or** same email, latest earlier order (ignoring orders cancelled or refunded before shipping, and payments never completed). Confirmed, Processing, Shipped, Out for delivery, RTO, Refused all fire. If the latest one is Delivered it does not fire.
2. **IP reuse by a new identity.** An earlier order (not cancelled, within 14 days) from the same hashed IP with a different phone or a different email. Fires even if that earlier order was delivered. Setting: a delivered latest order of **this** customer clears rules 1 and 2 (default on).
3. **Fast to checkout.** Checkout opened less than 45 seconds after the visit started (first beacon of the session).
4. **GPS far from the PIN.** Only when "Use current location" was used: more than 20 km between the GPS point and the PIN now in the form. Optional setting adds the PIN's own spread (default off). A Google address suggestion or a typed address is not GPS.
5. **Several units that are not a bundle.** Units outside an element combo, 2 or more. A bundle is not counted; a combo code flagged safe is not counted.
Plus: staff **Trusted** phone = always Normal; **Always-token** phone = always Risky. And one non-rule reason: if a courier is set up but gave no answer for the PIN and nothing is remembered, COD stays available but the checkout is treated as Risky (setting).

## COD availability by PIN
`lib/cod-availability.js` (pure, tested) with a small provider interface and a database cache (`pin_cod_cache`, 24 hours, a setting).
Order: admin "COD off" / "not on the allowed list" → no. Else Shadowfax if `SHADOWFAX_API_TOKEN` is set: fresh cache, else a live call; if the call fails, the last cached answer (even old), then the admin allowed list, then **no answer** (COD stays on, checkout is Risky). With no courier set up nothing changes. The checkout shows a disabled COD card ("Cash on delivery isn't available for this PIN. Pay online and save Rs X"), prepaid stays selected, and the order route refuses COD for that PIN (422).

### Shadowfax: what the current documentation says (read 7 Dec 2026)
- Endpoint: `GET /api/v1/clients/serviceability/?service=<type>&pincodes=<comma list>` with `Authorization: Token <token>`. Response: a list of `{ "code": <pincode>, "services": [<tiers>] }`.
- **There is no cash on delivery field.** The page says no field indicates COD or prepaid. So Shadowfax is used only as "can the courier deliver to this PIN at all": a PIN that is not listed means **no COD** there; a listed PIN counts as COD allowed because nothing better is available. If you want COD limited more finely, use the admin lists.
- Credentials (already in `SHADOWFAX_NOTE.md`, now also in `SETTINGS_GUIDE.md`): `SHADOWFAX_API_TOKEN` (required), `SHADOWFAX_ENV` (`staging` default or `production`), `SHADOWFAX_SERVICE`, `SHADOWFAX_TIER` (optional), `SHADOWFAX_ENFORCE=1` (optional, blocks **all** orders to PINs it cannot serve). Staging and production tokens differ: **use the production token and `SHADOWFAX_ENV=production` for real checkout**, because staging may list different PINs and would switch COD off in the wrong places.
- How it was verified: the code was run against a local stand-in server that answers in the documented format (listed PIN, unlisted PIN, wrong token), end to end through the PIN route. No real Shadowfax call was made from here.

## SQL to run
`supabase/migrations/017_order_risk_rules.sql` in the Supabase SQL editor (safe to run twice). It adds `risk_version` (old results are marked 1 = earlier rules and stay readable), `cod_pin_available` and `cod_pin_source` on orders and checkouts, the `pin_cod_cache` table, `discounts.safe_bundle`, two indexes, and removes the old points settings from the saved settings (mode and token amount keep their values). Nothing is dropped. `supabase/schema.sql` is updated. If the server later says "permission denied for table", run `005_grants.sql` again.

## Settings (Admin > Settings > Order risk) and defaults
| Setting | Default |
|---|---|
| Mode: Off / Shadow / On | **On** |
| Advance token | Rs 99 |
| Delivered earlier order clears rules 1 and 2 | On |
| Rule 2 window | 14 days |
| Rule 3 seconds | 45 |
| Do not time a visit that began on the checkout page (reminder links) | On |
| Rule 4 distance | 20 km; add the PIN's spread: off |
| Rule 5 units | 2 |
| Remember a PIN's COD answer | 24 hours |
| No COD answer for a PIN: treat as Risky | On |
Shadow mode records everything and changes nothing for customers. The numbers are all editable. Old saved values of the earlier version are ignored (the new settings use new names, so an old "200 km" can never leak into the 20 km rule).

## Rules removed
Repeat-within-14-days, past RTO/refusal, generic landmark, 200 km distance, fast-fill under 20 seconds, late night, several sizes, junk name or email, many orders per IP, same address with another phone, address soft flags as risk, the points system and threshold, "trusted customers skip rules". Kept: the two staff buttons (Trusted, Always-token). Note: **an earlier RTO is now only caught when it is the customer's latest order** (rule 1). See decision 3.

## Admin
Orders list and order page: Risk badge, plain reasons, token state (Not needed / Required, not paid / Paid with "Token paid, order confirmed" and the balance due), and if COD was off for the PIN, which source said so. Old orders show "earlier rules". Abandoned: verdict, reasons, "Token asked, not paid". **Risky checkouts** tab: reason filter now lists the five rules. Cancelling a token-paid order before shipping still shows "Token refund due".

## Checkout
Two radio cards, Pay online pre-selected with "You save Rs X" and the total; Cash on delivery with its charge and total. A Risky customer who taps COD sees only: "An advance of Rs 99 is needed ... Pay Rs 99 now and Rs Z on delivery." Measured in headless Chromium at 390 and 1280 px: switching cards moves nothing (online card top, card heights and page height identical before and after; the pay button now has the same height for both).

## Signals that can be unavailable (the rule is skipped, and the admin reasons list can show why)
- **Rule 3** needs the first beacon of the visit. It is missing for staff browsers, bots, blocked trackers and when beacons are delayed; it is skipped and not guessed. Visits that began directly on the checkout page (reminder links) are skipped by default.
- **Rule 2** needs the IP: skipped locally or if the host hides it. Orders from before the earlier version have no IP hash. Set a fixed `RISK_IP_SALT` in Vercel.
- **Rule 4** needs GPS use and a position for the PIN.
- **Abandoned checkouts** are checked without an address (rule 4 cannot apply).

## Terms and privacy text
Both lines are already in the built-in policies from the earlier version. **If you edited these pages in Admin > Legal pages, your text was not overwritten; paste these in yourself:**
- Privacy ("data we collect"): "A scrambled (salted, hashed) form of your network address (IP address), your order details and your order history with us, used to check orders for fraud and repeat patterns. We do not store the raw IP address for this."
- Terms (cash on delivery) **NEEDS A LAWYER'S REVIEW**: "On some orders we ask for a small advance (shown at checkout, currently Rs 99) to offer cash on delivery. It is paid online, deducted from your total, and the balance is paid on delivery. If we cancel the order before dispatch, the advance is refunded. If the order is refused or not accepted at delivery after dispatch, the advance is kept to cover shipping and handling costs."

## Tests
`npm test`: 136 passing. New and rewritten: each rule alone and combined; latest earlier order Delivered, Confirmed, Processing, Shipped, Out for delivery, RTO, Refused, Cancelled before and after shipping; same phone with a delivered order is Normal; same IP with a different phone is Risky even if delivered; 44 / 45 / 46 seconds; 19.9 / 20.1 km, no rule without GPS or with typed or Google addresses; two of the same product, two different products, a bundle alone, a bundle plus one single, a bundle plus two singles, a safe combo code; COD admin list, Shadowfax yes/no, cache for 24 hours and its setting, API failure falling back to the last cache, then the admin list, then "no answer"; the server refusing COD without the token for a Risky checkout and COD for a non-COD PIN with a tampered browser; Normal COD and prepaid unchanged; the saving equals the real discount; Shadow and Off change nothing; settings validation (old points settings dropped). `next build` passes.

## NOT tested
- A real Razorpay payment of the Rs 99 token and its webhook.
- Real Shadowfax calls (only a stand-in server in the documented format).
- Real orders, the migration on your live database, and the history queries (last order, same IP, visit start time) against real data. They run only against a database; the rule logic around them is tested with sample inputs. The create and risk-quote routes could not be run end to end without a database.
- Real phones, Safari, real GPS.
- Admin sign-in and the CSV download in a browser (the Risky checkouts, order, abandoned and settings screens were rendered with sample data at 390 and 1280 px).

## Decisions for the owner
1. **Token terms:** refunded if we cancel before dispatch, kept if delivery is refused after dispatch. Needs a lawyer. Decide who refunds by hand (nothing is automatic).
2. **IP window:** 14 days, same for everyone. A shared office, hostel or mobile network IP will make different people Risky; lower the days or use Shadow first.
3. **Add back a past-RTO rule?** Rule 1 only looks at the latest order, so a customer with an old RTO who later got one delivery order is Normal. Do you want a separate "any earlier RTO or refusal" rule?
4. **Hide COD for the worst orders later?** For example Risky for several reasons at once. Not done.
5. **Reminder-link visits:** I added a setting to skip the 45-second rule for visits that began on checkout (WhatsApp reminders), otherwise every recovered customer would be Risky. Keep it?
6. **Combo codes:** a code flagged "safe bundle" makes the whole bag count as a bundle. Flag only real combo codes.
7. **Shadowfax means "can deliver", not "COD"**: confirm with your account manager whether a COD-specific PIN list exists, and use the admin lists meanwhile.

---
# Follow-up (7 Dec 2026, morning): checkout address back to the earlier layout
**Apply on top of `brhma-update-risk-rules-7dec.zip`.** No SQL to run.
- **Address order:** Full name, Email, Phone, House / flat no., Area, Landmark, PIN code. A small **"Use current location"** button sits on the right of the House / flat no. field. The "Add address" button and the locked-PIN mode are gone.
- The button only fills Area, PIN, city and state (needs the Google key, as before; without it the button is hidden). Everything stays editable, including the PIN.
- **Rule 4 (GPS far from PIN) stays, as an optional rule:** it only runs when the customer pressed "Use current location" and then changed the PIN. Typed and Google-suggested addresses are never checked by it. Because the PIN is no longer locked after a location fill, this rule can now actually fire.
- The other rules are unchanged: 2+ units that are not a bundle, checkout reached in under 45 seconds, last order (same phone or email) not delivered, same IP under a different phone or email. Each makes the checkout Risky and asks for the Rs 99 token on COD.
- Not tested: real GPS on real phones, the live Google key. Tested in headless Chromium at 360, 390 and 1280 px with sample data.

---
# Follow-up 2 (7 Dec 2026, noon): two-button address, typed-address rule, 30 seconds
**Apply on top of `brhma-update-checkout-address-7dec.zip`** (which sits on `brhma-update-risk-rules-7dec.zip`). **SQL to run:** `supabase/migrations/018_risk_30_seconds.sql` (changes a saved 45 to 30; any other value you set is kept; or just change the number in Admin > Settings > Order risk).
**Checkout address**
- After name, email and phone: two buttons, **Use current location** and **Or add address**. The small button next to the house number is gone.
- *Use current location*: the phone's GPS is read with high accuracy and the app waits up to 9 seconds for a fix within 40 metres (it takes the best fix it got). Area, PIN, city and state are filled; House / flat no. and Landmark stay empty. Area (with Google suggestions or typed) and PIN stay editable; a link "Add address instead" is shown.
- *Add address*: House / flat no., Landmark, Area (Google suggestions), PIN code. Picking a Google suggestion fills area and PIN; the PIN fills city and state, which the customer never sees (admin only).
- Field order in both: House, Landmark, Area, PIN.
**Rules now (Risky if any one fires; Risky COD needs the Rs 99 advance online and the rest on delivery)**
1. Last order (same phone or email) not delivered. 2. Same IP used by a different phone or email. 3. Checkout reached in **under 30 seconds** (was 45). 4. GPS far: only for customers who used the location button and then changed the PIN to one more than 20 km from the GPS point. 5. **Typed address (new):** the area was typed by the customer instead of chosen from Google suggestions, or the customer changed the PIN after a Google pick. 6. Two or more units outside a bundle.
- Editing the area of a Google pick counts as typed. Editing the area after a location fill keeps it as a location fill (judged by rule 4 only). Choosing a Google suggestion after a location fill makes it a Google address.
- Rule 5 has its own switch in Settings ("Rule 5: typed address ..."). **If Google address search is off (no `GOOGLE_MAPS_API_KEY`) or is down, every address is typed, so every checkout becomes Risky** while the switch is on. Switch it off in that case.
- Returning customers whose saved details are pre-filled have not picked from Google, so they are treated as typed.
**Not tested:** real GPS accuracy on real phones, the live Google key, and the live database. The browser flow was run in headless Chromium with sample answers at 390 and 1280 px.
**Known gap:** the browser tells the server whether the address came from Google or GPS; a person who edits the request by hand could claim Google. Fine for catching honest typed addresses, not for stopping a determined fraudster.

## Follow-up 3 (7 Dec 2026, 12:40): Google not working is not the customer's fault
Rule 5 (typed address) is **skipped** when Google could not help: the server has no `GOOGLE_MAPS_API_KEY`, or in the customer's browser the suggestions, the place lookup or the location lookup failed (including location permission refused or no GPS fix). The customer then types freely and the checkout is not Risky for that reason; the admin reason list shows "not judged". All other rules still apply. If Google works again later in the same checkout (a pick or a location fill succeeds), the rule applies again. No SQL.

---
# Follow-up 4 (7 Dec 2026, evening): flag only, no token
**Apply on top of `brhma-update-google-down-7dec.zip`.** **SQL to run:** `supabase/migrations/019_risk_flag_only.sql` (sets the saved mode to "Flag only").
- **Customers:** nothing about risk changes what they see or pay. Two payment cards: Pay online (selected first) and Cash on delivery (COD charge, total, payable on delivery), then the pay button (Razorpay for online). No advance token is asked, whatever the verdict. Address form: House / flat no. with a small **Use current location** button on its right, then Landmark, Area (typed or picked from Google suggestions), PIN code. A Google pick fills the PIN; otherwise the PIN is the one the customer types. City and state come from the PIN and are hidden. The old two-button start ("Add address") is gone. The button only shows when Google address search is available.
- **Team:** every order is still marked Normal or Risky with plain reasons, shown in Admin > Orders (badge and the "Risky orders (to call and check)" filter) and on the order page ("Risky: call the customer and check this order before shipping"). Also the Risky checkouts tab.
- **Mode (Admin > Settings > Order risk):** "Flag only (current)", "On" (also asks Risky customers for the Rs 99 token, paused), "Off". The token settings stay saved for later.
- **Rules that flag (any one):** last order not delivered; same IP under a different phone or email; checkout in under 30 seconds; GPS far from the PIN (only if the location button was used); area/PIN typed instead of chosen from Google (skipped if Google was not working); **house number has no digit (new)**; **landmark does not look like a real name (new)**; **area does not look like a real name (new)**; two or more units outside a bundle. Rules 6 to 8 have one switch in Settings.
- "Looks like a real name" is a simple test (not junk words like na/ok/test, not repeated or keyboard letters, at least 3 letters, a vowel in longer words). It can flag real but unusual names, such as an all-consonant abbreviation; that only means a call.
- Tested: 140 tests, build, and the payment cards at 390 and 1280 px with sample data (no jump, no risk wording). Not tested: real orders or the live database.

---
# Follow-up 5 (9 Dec 2026): every rule in Settings, with Mark Risky and Ask token per rule; Duplicate order and High order value
**Apply on top of `brhma-update-flag-only-7dec-v2.zip`.** **SQL to run:** `supabase/migrations/020_risk_rule_settings.sql` (turns the checks back to On, removes three old switches that the new boxes replace).
**Admin > Settings > "Order risk rules"** now lists every rule. For each rule two boxes: **Mark Risky (call and check)** and **Ask token (cash on delivery)**. Ticking Ask token also ticks Mark Risky; unticking Mark Risky also unticks Ask token; neither ticked = rule off. The numbers of each rule (days, seconds, km, units, amount) sit inside that rule. One box at the top sets the **token amount for cash on delivery (Rs 99)**. A top selector: On / Record only (marks Risky, nobody asked for a token) / Off.
**Defaults after this update**
| Rule | Mark Risky | Ask token |
|---|---|---|
| Duplicate order (new) | yes | **yes** |
| High order value, above Rs 5,000 (new) | yes | **yes** |
| Last order not delivered, Same IP new identity, Fast to checkout (30 s), GPS far (20 km), Typed address, House number incomplete, Landmark odd, Area odd, Several units (2+, not a bundle), COD answer unknown | yes | no |
Change any of these in Settings; no code change needed.
**How the two new rules work**
- **Duplicate order:** the same items (same product and same size, any quantity) as an earlier order of the same phone or email that is not delivered yet (Confirmed, Processing, Shipped, RTO, Refused), placed within 30 days (setting). A delivered earlier order is not a duplicate (the customer received it). Cancelled-before-shipping and unpaid attempts do not count. Orders from before this update that have no item list are skipped.
- **High order value:** the order value after discounts, before shipping and the COD charge, strictly above the amount (Rs 5,000 default; 0 turns it off). Your usual order is Rs 2,600, so a two-piece Rs 5,200 order now asks COD customers for the token. Change the amount if that is not what you want.
**Token behaviour:** the token is asked only from a cash on delivery customer, only when the order matches a rule ticked Ask token (or the phone is marked Always flag as Risky), and only when the top selector is On. Online payers are never asked. Risky orders with no Ask-token rule just show "Risky: call and check". The order page lists each reason and marks the ones that ask for the token.
**Tested:** 144 tests (each new rule, the boundaries, the per-rule flag/token logic, settings validation), build, and the Settings screen in headless Chromium at 390 and 1280 px (tick logic, no sideways scroll). **Not tested:** real orders, the live database, a real Rs 99 payment, saving from the real admin login.
