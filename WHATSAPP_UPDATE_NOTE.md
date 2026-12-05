# WhatsApp update (adds to the Clarity + address update zip)

1. Run SQL: 008, 009, 010 if not yet run, then 011_whatsapp_notifications.sql.
2. Vercel: add CRON_SECRET (long random text). Use the Pro plan (10-minute timer). Redeploy.
3. WhatsApp Manager: create the templates in WHATSAPP_NOTIFICATIONS.md (A, B, C now; D later).
4. Admin > Settings: tick the WhatsApp messages you want; set the cart reminder wait, discount % and code life.
5. Follow the test steps in WHATSAPP_NOTIFICATIONS.md section 4.

Tested here: 89 unit tests (links, message values, one message per order, reminder timing and consent, edit rules, stock, code handling), the SQL on PostgreSQL 16 twice (size change, sold out rolls back, shipped refused, address change, customer totals, anon cannot call), production build, headless Chromium at 390 and 1280 px with stand-in API answers (order link, editor, shipped view, bad links, bag recovery with code, opt-in box, admin orders banner/badge, order edit history).
NOT tested: real WhatsApp sends or Meta approval of the templates (wording may need changes), the URL button parameter against Meta, the Vercel cron firing, the real database from the browser pages, a real order edit end to end, real phones/Safari, the quick-reply STOP webhook payload shape.

Decisions for you: paid orders cannot change amount here; reminder checkbox is unticked by default (ticked-by-default would send more but is weaker consent); reminder code is 1 use, discount on top of any prepaid discount; link = key (no OTP).
