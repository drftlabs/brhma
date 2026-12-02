# Address update: auto-fill and address check

Built on the code up to `brhma-update-pixel.zip` plus the no-zoom change. This zip holds only the files that changed.

## Deploy (about 10 minutes)
1. Unzip over your project folder (the `brhma-store/` folder merges in), commit and push to GitHub. Vercel deploys.
2. **Supabase > SQL Editor**: run `supabase/migrations/008_address_verification.sql`. Safe to run twice. It only adds columns to orders. Stock and existing orders are untouched. **Run it before or right after the deploy**: orders placed in between fail until it is run.
3. Optional but recommended: Google key. Follow **SETTINGS_GUIDE.md, Part 2b** (project, billing, Places API (New) + Geocoding API, one key restricted to those two, daily quota cap, budget alert). Add `GOOGLE_MAPS_API_KEY` in Vercel and redeploy. Without it the form still works: typing, and city/state from the PIN. The location button and suggestions simply do not appear.
4. Optional: create the WhatsApp template `address_confirm` (wording in WHATSAPP_SETUP.md) for the "ask customer to confirm address" button.
5. Admin > Settings > Payments and delivery: fill the lists (Not serviceable PINs, COD off PINs) if you want them, and decide on "Require prepaid when address is flagged" (off by default).
6. Run the new test in SETTINGS_GUIDE Part 4 (last checklist line).

## What changed
- **COD only for listed PINs (added after the first version):** new Settings box "Cash on delivery ONLY for these PIN codes" (up to 25,000 entries). Filled = COD only there, for the product-page PIN checker and checkout (the COD button disappears and the server blocks COD for other PINs). Empty = COD everywhere, so nothing changes until you fill it. No new SQL.
- Checkout address is now: Use current location, House / flat no., Area, PIN, City, State, Landmark. Order of fields as asked. House and landmark are always typed.
- GPS: the browser asks only when the button is tapped. The server turns coordinates into an address with Google. If the customer says no, or it fails, nothing is shown and the cursor goes to House no.
- Typed: after 3 letters and a 300 ms pause, suggestions (India only, "Powered by Google"). Picking one fills area, PIN, city, state and keeps the coordinates. One session token per address entry on every search and the final details call. Nothing fires on focus.
- City and state always come from the PIN list inside the site (India Post data, no outside call). The PIN list wins over Google. A PIN with several areas shows an "Areas in this PIN code" dropdown. Editing the PIN refills city/state. After a GPS fill a small "Check this is your area" note shows.
- Server check at order creation (`lib/address-check.js`, covered by tests):
  - **Blocks the order**: PIN not in the list, missing house/area/landmark, junk text ("asdf", "xxxx", repeated characters, digits-only landmark, "test"…), PIN on the Not serviceable list, and cash on delivery for a PIN on the COD off list (online payment still goes through).
  - **Flags only (order still goes through)**: typed PIN far from the pinned location, PIN different from the one Google gave, state typed differently from the PIN's state (corrected), COD without a confirmed phone.
  - City and state are corrected on the server from the PIN.
- Distance rule I chose: flag when the PIN's centre is more than **35 km plus that PIN's own spread** from the pinned point. The source data's PIN centres are rough (some Kolkata PINs are about 30 km off), so a tighter number would flag good orders.
- Admin > Orders: flagged orders show a "check address" badge in the list, and a notice on the order with the reasons, a Google Maps link to the pinned spot, and a button to send the customer a WhatsApp confirmation. The order export has an "Address check" column.
- Settings: two PIN lists (comma or new-line separated, `79*` means a whole region) and the prepaid-if-flagged switch. The lists are not sent to browsers.
- Privacy policy text now mentions location (only on tap), Google as a processor, and the Meta advertising cookies (new sentence, not asked for in detail: please read it). **If you ever edited the privacy text in the database, those edits are not touched; add the same lines by hand.**
- The product-page PIN checker now reads the same built-in list.

## New variable
`GOOGLE_MAPS_API_KEY` (server only, never `NEXT_PUBLIC_`). Optional `WHATSAPP_ADDRESS_TEMPLATE` (default `address_confirm`).

## Things you should know
- **PIN data source.** data.gov.in was not reachable from where I built this. I used the public npm package `@devzoy/indian-pincode-geo` 2.1.0 (snapshot 3 Oct 2025, derived from the India Post directory, 19,586 PINs) and processed it into `lib/pin-data.js` (script: `scripts/build-pin-data.mjs`). Nothing was invented. 346 PINs have no usable coordinates, so the distance check skips them. For the official file, download the India Post "All India Pincode Directory" from data.gov.in and re-run the script, or send it to me. The data licence (GODL-India) needs attribution: "Data: India Post, via data.gov.in". Put this in your footer or policy if you want to be strictly correct.
- **Account address book**: this shop has no saved-address screen or table (addresses live on orders), so nothing to change there. The saved checkout details on the customer's device now use the new fields; old saved single-line addresses are ignored.
- Orders from a checkout page opened before this deploy get "The checkout was just updated. Please reload." once.
- Google costs: free monthly allowances apply, then about $1.50 per 1,000 for each. Check Google's current price page. Set the quota cap in step 3.
- Customers who tap "Use current location" send coordinates to our server and Google; the order stores them (policy text updated).

## Tested
- 58 code tests (npm test), including PIN lookup, pass / soft flag / hard block / junk text / mismatched PIN, the PIN-list admin input, and a test that the Google key and PIN data are not in any browser file. Also checked the built `.next/static` files by search: no key name, no PIN data.
- Production build passes. Public pages are still static/cached; the address routes are not cached and are rate-limited per IP.
- Headless Chromium, 320, 375, 768, 1024 and 1440 px: GPS path, typed path (3-letter minimum, pause, no call on focus or page load, same session token across searches, new token for the next entry, keyboard selection), location denied, Google down, no Google key (button and suggestions hidden), several-areas dropdown, unknown PIN message, empty-form errors, no sideways scrolling. 77 checks, all pass. Google answers in these tests were **stand-ins**.

## NOT tested
- Real Google calls (suggestions, place details, reverse geocoding) and your real key and quota.
- Real GPS on phones, and Safari / iPhone behaviour.
- A full real order end to end (needs Supabase, Razorpay and WhatsApp): the order-creation code is built and compiled, and the check module is unit tested, but the combined route was not run against a database.
- The WhatsApp address-confirm message (needs your approved template).
- Running migration 008 on your database.

## Decisions for you
1. Keep 35 km + spread as the distance rule, or tighten after you see real flags?
2. Turn on "Require prepaid when address is flagged"? It stops COD for flagged addresses, so some honest customers will have to pay online. Off by default.
3. Replace the PIN data with the official data.gov.in file when you can.
4. Create the `address_confirm` template now or later.
5. Where to show the data attribution line.
