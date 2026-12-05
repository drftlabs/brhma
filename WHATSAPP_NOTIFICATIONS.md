# WhatsApp order messages, order link and cart reminder

What the shop now sends on WhatsApp, when, and exactly what to create in WhatsApp Manager. Read WHATSAPP_SETUP.md first (token, phone number ID, webhook). Meta renames menus often; if a name differs, follow Meta's current guide.

## 1. What is sent and when

| Message | Template name | Category | Sent when |
|---|---|---|---|
| Order confirmed | `brhma_order_confirmed` | Utility | Right after the order is confirmed: online payment verified, or the COD code accepted. Once per order. |
| Order shipped | `brhma_order_shipped` | Utility | When staff press **Mark shipped** in Admin > Orders with courier, AWB and tracking link (first time only). The "send again" tick in that box sends it again. |
| Cart reminder | `brhma_cart_reminder` | Marketing | By the timer, only for shoppers who **ticked the WhatsApp box** at checkout, left without ordering, after your waiting time (default 60 minutes, up to 48 hours later), between 9 am and 9 pm India time, once per checkout. Never to a number that replied STOP, and never if that number already ordered. |
| Order delivered | `brhma_order_delivered` | Utility | **Built but off.** Turns on with Settings > "Send a delivered message" once the template exists. Today it fires when staff press **Delivered** in the order page. Later a courier webhook can do the same (section 7). |

The customer's order link is in every message button. Order link: `https://brhma.store/o/<long private code>`. It shows the order, its timeline and the courier tracking number (a link to the courier's tracking page). Until the order is shipped it also shows **Change this order**.

Several brands share your WhatsApp account, so every template says **BRHMA** in its own text, and the names start with `brhma_`. Templates belong to the account, not to one brand; the prefix stops another brand reusing a name. Ideally each brand has its own phone number so the chat header shows the right display name. The cash on delivery code (`cod_otp`) is an Authentication template: Meta writes its text and it cannot name the brand, so it relies on the number's display name.

## 2. Create the templates

WhatsApp Manager > **Message templates** > **Create template**. Language **English** (`en`) for all (if you pick English (US), set `WHATSAPP_TEMPLATE_LANG=en_US`). No header. Names must be exactly as below, or set the matching variable in Vercel.

Rules Meta checks: a variable cannot be the first or last thing in the body; numbers must be in order ({{1}}, {{2}}...); you must give a sample for each. Keep Utility templates free of offers and promotion, or Meta moves them to Marketing (dearer).

### A. `brhma_order_confirmed`  (category **Utility**)
Body:
```
Hi {{1}}, thank you for ordering from BRHMA. Your order is confirmed.

Order ID: {{2}}
Items: {{3}}
Amount: {{4}}
Payment: {{5}}

Use the button below to view your order. You can change sizes, items or your address until it ships.
```
Samples: {{1}} Asha, {{2}} BR-100245, {{3}} Orbit Tee × 1 + 1 more, {{4}} ₹3,199, {{5}} Cash on delivery, pay ₹3,199 on delivery.
Button: **Call to action > Visit website**. Text `View or edit order`. URL type **Dynamic**. URL `https://brhma.store/o/{{1}}`. Sample for the button: `3f2b8c1e9a474d528e6b0c1d2e3f4a5b0123456789ab`.

### B. `brhma_order_shipped`  (category **Utility**)
Body:
```
Hi {{1}}, your BRHMA order {{2}} has shipped.

Courier: {{3}}
Tracking number: {{4}}

Use the button below to track your parcel. Orders cannot be changed after they ship.
```
Samples: Asha, BR-100245, Delhivery, 36001234567890.
Button: Visit website, text `Track order`, Dynamic, `https://brhma.store/o/{{1}}`, same button sample as above.

### C. `brhma_cart_reminder`  (category **Marketing**)
Body:
```
Hi {{1}}, you left {{2}} in your BRHMA bag. Complete your order within {{3}} hours and get {{4}}% off, applied automatically.

Tap the button below to return to your bag.
```
Samples: Ravi, Orbit Tee × 1 + 1 more, 24, 5.
Buttons, **in this order**: first **Visit website**, text `Complete my order`, Dynamic, `https://brhma.store/r/{{1}}`, sample `sess-1234abcd.0123456789abcdef0123`. Second **Quick reply**, text `Stop messages`. The URL button must be first: the shop fills button number 0.
Marketing messages need a clear opt-in. The shop only sends this to people who ticked the box at checkout, and a reply of `Stop messages` or `STOP` is saved and respected (needs the webhook of WHATSAPP_SETUP.md section 8 with the `messages` field subscribed).

### D. `brhma_order_delivered`  (category **Utility**) - create later
Body:
```
Hi {{1}}, your BRHMA order {{2}} has been delivered. Thank you for choosing BRHMA. You can view your order any time with the button below.
```
Samples: Asha, BR-100245. Button: Visit website, `View order`, Dynamic, `https://brhma.store/o/{{1}}`.

Approval usually takes minutes to a day. If Meta changes a Utility template to Marketing, edit the wording (remove anything that sounds like an offer) and resubmit.

## 3. Settings in Vercel and the admin
1. Vercel > Settings > Environment Variables: `CRON_SECRET` = a long random text (30+ characters). Vercel sends it to the timer automatically. Without it the cart reminder never runs.
2. Optional: `WHATSAPP_TPL_ORDER_PLACED`, `WHATSAPP_TPL_ORDER_SHIPPED`, `WHATSAPP_TPL_ORDER_DELIVERED`, `WHATSAPP_TPL_CART_RECOVERY` if you used other names.
3. The timer is in `vercel.json`: every 10 minutes. Vercel's free Hobby plan only allows a timer once a day, and Hobby is not for commercial sites, so use Pro.
4. Run SQL `supabase/migrations/011_whatsapp_notifications.sql` (safe to run twice).
5. Admin > Settings > Pricing and charges > **WhatsApp messages**: tick order confirmation and shipped (on by default). For the reminder tick it, set the wait (minutes), the discount % and how many hours the code lasts. The discount must be 1% or more: the template promises it.
6. Redeploy.

## 4. Test it (use your own number)
1. Place a COD order. Within seconds you get the confirmation; the button opens your order. Admin > Orders > the order shows "WhatsApp messages: Order placed, handed to WhatsApp".
2. Open the link, change a size, save. Admin > Orders shows a red count in the menu, a banner and "edited by customer"; the order page lists what changed. A copy goes to the customer's and `ADMIN_NOTIFY_EMAIL` email.
3. In admin press **Mark shipped** with courier, AWB and tracking link: you get the shipped message. Open the link: no "Change this order" any more, and the AWB links to the courier.
4. Cart reminder: add to bag, fill the checkout name/phone/email, tick the WhatsApp box, leave. After your waiting time (during 9 am to 9 pm) the next 10-minute run sends it. To run it by hand: `curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://brhma.store/api/cron/recovery`. The answer says how many were sent. Open the link: bag restored, code applied at checkout.
5. If a message fails, the order page shows the Meta error number. Use the error table in WHATSAPP_SETUP.md.

## 5. What the customer can change (order link)
Until the order is shipped: size, colour, quantity, add or remove items, delivery address (house, area, landmark, PIN). The page shows the new total before saving. They cannot change name, phone or email, and not after shipping.
- **Cash on delivery orders:** any change; the total is recalculated (shipping, COD charge, codes) and the amount due changes.
- **Already-paid orders (online or part-paid COD):** only changes that keep the total the same (a size swap, a colour, the address). A change that alters the amount is refused with a message to contact you. Collecting extra money or refunding is not automated.
- Stock is held exactly: the old items go back on the shelf and the new ones are taken in one step; if anything is sold out nothing changes.
- A PIN you do not deliver to, or where COD is off for a COD order, is refused.
- The link is the customer's key: it is sent only to their WhatsApp. Anyone who gets the link can edit, as with any "magic link". The link page is never indexed, and Meta Pixel, Clarity and visitor tracking are switched off on it.

## 6. Cost
Meta charges per delivered template. India rates seen in May-Oct 2026 sources: Utility about ₹0.115 to ₹0.145, Marketing about ₹0.86 to ₹1.09, before GST. Rates change, check Meta's rate card for India. An order costs about 2 utility messages (3 with delivered). A cart reminder is one marketing message per abandoned checkout.

## 7. Order delivered, later
Today "delivered" is set by staff (button on the order page). To do it automatically, a courier or Shiprocket webhook would call the same action: plan 'deliver' in lib/order-actions.js, then `notifyDelivered(order)` in lib/notify.js (already written). Not built: it needs your courier and its webhook format. Likewise the tracking page shows the courier's own tracking link; showing live courier status inside BRHMA needs the courier's API.
