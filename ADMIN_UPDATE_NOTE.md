# Update: bulk tools, dashboard, new photos and banners, page editor, Meta Pixel
This one package includes every change since the sizes/Vercel update. Use it instead of brhma-admin-update.zip, brhma-update-admin-photos.zip and brhma-update-latest.zip (none were deployed).

## Install
1. Copy these files over your project (same folders). No new packages and no new environment variables.
2. Supabase > SQL Editor: run `supabase/migrations/007_admin_tools.sql`. Safe to run again.
   Until you do, the dashboard shows sales but no visits or funnel, and bulk stock saving asks you to run it.
3. Commit, push and let Vercel deploy.

## Where things are
| Job | Where | Permission |
|---|---|---|
| Bulk add and edit products | Products > Bulk upload / edit | products |
| Bulk photo upload and links | Media | media |
| Bulk stock (grid or CSV) | Inventory | inventory |
| Export orders or order items | Orders | orders |
| Dashboard | Dashboard | dashboard |
| Home and Our Story words and photos | Home & story pages | content |
| Meta Pixel ID | Settings | settings |

## No pinch zoom
Pinch and double-tap zoom are turned off on the whole site, including admin. Scrolling and the existing scroll animations are unchanged. This makes the site harder to use for people who need to enlarge text.

## Meta Pixel
- Admin > Settings > "Meta Pixel": paste your Pixel ID (digits only) and Save. Empty = off. Live within about a minute. No new variables, no SQL.
- Events: PageView, ViewContent (product page), AddToCart (also Buy now), AddToWishlist, InitiateCheckout, AddPaymentInfo (when the order is placed), Contact (message sent), Purchase (confirmed order page; once per order; includes COD).
- Product ids sent are the product web names (orbit, slipstream...). Use the same ids in a Meta catalogue. Values are in INR; Purchase value is the order total.
- No names, emails or phone numbers are sent. Staff pages are never tracked.
- Check in Meta Events Manager > Test events (or the Meta Pixel Helper browser extension) after deploying.
- Add a line about Meta advertising cookies to your Privacy Policy if it does not mention them (Admin > Legal pages).

## Photos and pages in this package
- Slipstream: new main, front and step-up photos (same file names, so existing products pick them up). If you replaced Slipstream photos in admin with uploads, update them there.
- Home banners: `public/banners/home-desktop.jpg` (wide) and `home-phone.jpg` (upright screens). Extra space beside a photo gets a soft fill; a photo wider than the screen has its sides trimmed. On upright screens the photo stops above the text card so the shoes stay visible.
- "Hero slides" is replaced by "Home & story pages". Old slides are no longer used. Staff who need to edit pages must be given the new permission (the owner has it already).
- Fixed: styling for Our Story (opening letters, stacked cards, sideways panels) was missing from the store build.
- No extra SQL for the page editor.

## Bulk order of work for new products
1. Media: upload photos. To get a ready sheet, name them `web-name-1.jpg`, `web-name-2.jpg` (1 is the main photo).
2. Products > Bulk upload / edit > Blank template (or Download all products). Paste links, using `|` between several.
   The "Product photos CSV" from Media edits photos of products that already exist. For new products, copy its links into the template.
3. Upload, read the preview, then apply. New products stay hidden unless `active` is `yes`.

## Safety rules built in
- Every upload shows a preview first. Rows with errors are skipped; the others can be applied. This is not all-or-nothing.
- An empty cell changes nothing. `[clear]` empties a value.
- The product sheet never changes stock of an existing product.
- Bulk stock changes are checked again inside the database. If a size sold in the meantime, it is skipped and reported.
- Uploading the same stock file twice does not add a delivery twice.
- Order exports contain customer details. Only staff with the `orders` permission can download them.
- Save CSV files as **CSV UTF-8** so Hindi and ₹ survive.

## Dashboard definitions
- All times are India time. Orders are dated by when they were placed.
- Sales: confirmed orders, without cancelled, refunded or unfinished-payment orders. A later cancellation lowers the earlier period.
- Visits, Added to bag, Reached checkout: counted once per visit.
- Came back to checkout (re-checkout): a person who opened checkout again at least 2 minutes after the first time in the period.
- Orders ÷ visits is approximate: ad blockers can hide visits.
- A period that is still running is compared with the same length of the earlier period.
- Hour and weekday filters apply to the figures, funnel and reports, not to "Needs attention", "Recent orders" or the order export.
- Abandoned bags: saved only when a shopper entered contact details; dated by the last change.

## Limits
- Products: 500 rows per upload. Stock: 3,000 rows. Orders export: 20,000 orders per file.
- Photos: 4 MB each. Larger ones are turned into smaller JPEGs in the browser (transparency becomes white). Media lists the newest 1,000.

## Test before relying on it
Sign in on the live site and try: one small product edit, two test photos, one stock change, one order export,
and compare today's dashboard orders with the Orders page.
In Home & story pages, change one line, upload one photo, save, and check the live page after a minute. Then press "Use original" and save.
