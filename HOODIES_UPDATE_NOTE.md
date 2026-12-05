# Hoodies + element combo update (4 Dec 2026)

## What is new
- 5 Drop 01 pocket hoodies (BR-D01-HD-ORB/SLP/EMB/TID/TER), Rs 3,499, sizes S to XXL, 5 photos each (25 photos in `public/products/<element>-hoodie-1..5.jpg`).
- Menu and footer: **Hoodies** and **Cargos**, each opens to the five elements.
- Home: new "Two pieces. Five elements." tiles, a scroll of the five hoodies and one of the five cargos, two product rows, a gallery that alternates hoodie and cargo photos.
- Product page: "Matching hoodie / Matching cargo joggers" link under Buy now, and **Buy the element combo** under the PIN check (two photos, separate size pickers, selling price, 20% off, combo price, "Add the bundle" and "Buy now").
- Our Story: new "What we make" section (hoodies, cargo joggers, t-shirts planned, more elements).
- Cargo joggers are renamed "<Element> Cargo Joggers" so bags and orders are clear. Old orders keep the old name.

## The 20% combo (server-checked)
- Bag lines carry a combo id. The server keeps the 20% only for exactly one hoodie plus its matching cargo joggers, one of each. Anything else (one half, different elements, two of one piece, tampered ids) is simply priced in full.
- Only those two lines are discounted. Another hoodie, jogger or item is full price, even the same size of the same product.
- Order: combo comes off first, then any discount code works on what is left, then free-shipping and the prepaid discount are judged on the result. If you would rather codes did not stack with the combo, say so.
- Removing one half in the bag removes both. In "change my order" links, removing one half takes the 20% off the other (total updates before saving).
- Saved on the order as its own line (`orders.bundle_discount`); shown in admin, order page, CSV export and dashboard discounts.
- The 20% is a constant (`BUNDLE_PERCENT` in `lib/bundle.js`).

## Deploy
1. Run `supabase/migrations/012_hoodies_and_bundles.sql` in Supabase (safe to repeat). It adds the hoodies (stock 0), collections Hoodies and Cargos, renames the joggers, adds `bundle_discount`, replaces `edit_order`, and adds the home section "Hoodies and cargos".
2. Deploy the code. 3. Admin > Inventory: set stock for every hoodie size (they start at 0 = sold out).
4. Admin > Home & story: the new tiles use `orbit-hoodie-3.jpg` and `orbit-lean.jpg`; change if you like.

## Please confirm (not decided by me)
- Hoodie MRP Rs 3,499 is the proposal in your sheet.
- Fabric: nothing is stated as fact. Pages say "heavyweight brushed-back cotton fleece, planned; to be confirmed". The "about 480 GSM" is not shown. Care text is marked suggested.
- Hoodie size chart: no measurements invented; the size guide explains the boxy fit and says a chart follows after the sample is measured.
- Hindi taglines for the hoodies are my drafts; need a native check.
- Ember chevrons point up on the hoodie (sheet note 6).
- Tide has no back photo among the 25, so its photos are labelled front, side, walking and hood-up only.
- Legal Metrology details (maker name and address, country of origin, net quantity) still needed on the page.

## Not tested
Real Razorpay payment and a live Supabase checkout with a combo were not run. Tested: unit tests (98 pass, 9 new for the combo), migration run twice on a local Postgres, production build, and 390 px and 1280 px browser checks of menu, home, product pages, combo block and bag.

## Checkout payment buttons (added before first deploy)
The two radio options and the single Pay button are replaced by two large buttons: blue "Pay online" (shows the prepaid offer, e.g. "10% off · ₹100 off", and the amount) and black "Cash on delivery" (shows the COD charge or "No COD charge", and the amount; if part is paid upfront it reads "Pay ₹x now, ₹y on delivery"). Both have a moving shine; online also glows, COD gives a small bounce. Motion is off for people who set "reduce motion". Pressing a button picks that method and places the order. Files: `components/store/CheckoutForm.jsx`, `store.css`. No SQL change.
