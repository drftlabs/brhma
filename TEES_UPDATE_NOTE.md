# Tees update (Drop 01, third category)

## Deploy
1. Run `supabase/migrations/013_tees.sql` in the Supabase SQL editor (safe to run twice). It adds the 5 tees at Rs 2,100, sizes S to XXL, stock 0, and a T-shirts collection.
2. Deploy the code. Set real stock for the tees in Admin > Inventory.
3. If you saved your own text for the home page tiles (Admin > Home & story), add the new T-shirts tile text there; the defaults now say "Three pieces. Five elements."

## What changed
- Tees: Orbit, Slipstream, Ember, Tide and Terrain Heavyweight Tee. Back photo is the main image, front is second. Text is from your md.
- Tee page scroll: back, zoom on the top of the print, zoom on the lower print, front, zoom on the front, then product info. Three detail zooms on the back photo follow.
- Combos: cargo + hoodie (as before) and cargo + tee, 20% off the pair, automatic, only on the two bundled lines. A tee page shows tee + cargo. A hoodie page shows hoodie + cargo. A cargo page shows tee + cargo first, then hoodie + cargo.
- Menu, footer, home page (tile, scroll, product row), gallery and Our Story now include T-shirts.
- Rules: a tee only pairs with its own element's cargo. Tee + hoodie is not a combo.

## To confirm
- Fabric (260 GSM French terry), print, care and trim are marked planned until the maker confirms.
- Hindi lines need a native check. No tee size measurements were invented.
- Terrain's third detail card is about the rust tape (the sleeve line is only visible on the front photo).
- More detail and lifestyle photos: add them in Admin > Products; they join the gallery.

## Not tested
Live Razorpay and Supabase checkout. Tested locally: 102 unit tests, build, migration on a local Postgres, phone and desktop browser checks.

## Lifestyle photos (added later the same day)
- 15 lifestyle photos (3 per tee: back, side, front) are in the product gallery of each tee (front, back, then the three) and in the home page gallery, which now shows 14 photos with all three lines. They are also in migration 013 (re-run is safe; if 013 was already run before this version, products are not overwritten, so add the photos in Admin > Products or delete the five tee rows and run 013 again).

## Changes on 5 Dec afternoon
- Combo box is shorter: "Slipstream tee and cargo joggers at 20% off", small thumbnails, "Total price of tee and joggers", "Price after 20% discount", then Add the bundle / Buy now. The long discount line is gone. The "Matching ..." card under Buy now is removed on all product pages.
- Home page: tiles and the scroll rows now run Cargos, T-shirts, Hoodies. The T-shirts tile uses a lifestyle photo (orbit-tee-life-3). Each tile opens a collection page: /collections/cargos, /collections/t-shirts, /collections/hoodies, with all five pieces; the whole card is a link.
- Checkout: the WhatsApp reminder checkbox is removed. Order updates and the one unfinished-checkout reminder now always go on WhatsApp for everyone who enters a phone number. The Terms line already mentions WhatsApp messages.
- Checkout order summary: a minus button on each line removes it. Removing one half of an element combo removes both.
- Home tiles now show the lowest price of each line ("From ₹2,100" etc.), read from the live catalogue, so edits in Admin show after the cache refreshes (about a minute).
