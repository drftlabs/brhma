# Supabase, Vercel and admin settings

Follow this in order. Menu names are as we know them; Supabase, Vercel, Razorpay and Meta rename menus from time to time.

## Part 1. Supabase

### 1. Create the project
- Region: Mumbai (ap-south-1) if offered. Save the database password.
- Keep the **Data API** enabled.
- If you see **Automatically expose new tables**, you can leave it off. File `005_grants.sql` gives the needed permissions.

### 2. Run the database files
SQL Editor > New query. Paste one whole file, press Run, check for "Success", then do the next:

1. `supabase/schema.sql`
2. `supabase/migrations/001_functions.sql`
3. `supabase/migrations/002_security.sql`
4. `supabase/migrations/003_storage.sql`
5. `supabase/migrations/004_seed.sql`
6. `supabase/migrations/005_grants.sql`  **(new, required)**

**Added the products before size 38 was introduced?** Also run `supabase/migrations/006_add_size_38.sql` once, then enter size 38 stock in Admin > Inventory. New setups already include 38.

**Already ran files 1 to 5 earlier?** Run `005_grants.sql`. Running `004_seed.sql` again will **not** change rows that already exist, so newer product text (Buy now colour, limited drop line, waist and care text) must be added in Admin > Products.

If you add tables later, add their permissions and run `005_grants.sql` again. It resets browser access to the public catalogue only, so add any extra browser grant to that file.

### 3. API keys
**Using the Supabase integration for Vercel?** The code also accepts the names it creates: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`. Check that these and `NEXT_PUBLIC_SUPABASE_URL` exist for Production, then redeploy. The database files, owner login and sign-in URLs below are still done by hand.

Project Settings > **API Keys**. Use the new key types. Supabase is retiring the old `anon` and `service_role` keys.

| Vercel variable (name stays as written) | Paste this |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Publishable** key, `sb_publishable_...` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** key, `sb_secret_...` |

The secret key has full access. Put it only in Vercel. Never in GitHub, chat or email.

### 4. Authentication > Sign In / Providers
- **Allow new users to sign up:** ON (customer accounts need it; it never gives admin access).
- **Email** provider: ON.
- **Confirm email:** ON. **Do not switch this off.** Guest orders are shown to an account by email only after that email is confirmed.
- Minimum password length: 8 or more.
- Phone and social providers: not used.

### 5. Authentication > URL Configuration
- **Site URL:** `https://YOUR-DOMAIN`
- **Redirect URLs:** `https://YOUR-DOMAIN/auth/callback` (for local testing also `http://localhost:3000/auth/callback`)

### 6. Authentication > Emails > SMTP settings
Set up custom SMTP so sign-in emails reach customers. The built-in sender is only meant for testing. With Resend: host `smtp.resend.com`, port `465`, username `resend`, password = a Resend API key, sender = an address on your verified domain.

### 7. Storage
`003_storage.sql` creates the `media` bucket. Check that it exists and is **Public**. Nothing else to set.

### 8. Create the owner login
1. Authentication > Users > **Add user**: your email, a strong unique password, **Auto confirm** on.
2. Open `supabase/create-owner.sql`, change `YOU@yourdomain.com` to that email, run it in SQL Editor.
3. Do this only after files 1 to 6. To check: Table Editor > `admins` shows one row with `is_owner` = true.

### 9. Before real sales
Check your Supabase plan's current limits on pausing and backups. A shop needs a project that stays on and has backups.

## Part 2. Vercel

1. Import the GitHub repository. Framework: Next.js. Keep the default build settings. The project asks for Node 22.
2. Settings > **Environment Variables**: add every name in `.env.example` (the README explains each). Leave `OTP_TEST_MODE` empty on the live site.
3. Add your domain, set `NEXT_PUBLIC_SITE_URL` to it (with `https://`), then **redeploy**. Redeploy after changing any variable.
4. Pick a function region near your Supabase region (Mumbai).
5. Check Vercel's current plan terms. The free Hobby plan is meant for non-commercial use.

**Razorpay** (start with test keys): `RAZORPAY_KEY_ID` and `NEXT_PUBLIC_RAZORPAY_KEY_ID` get the same key ID; `RAZORPAY_KEY_SECRET` gets the secret. Add a webhook to `https://YOUR-DOMAIN/api/razorpay/webhook` with events `payment.captured` and `order.paid`, and put the same webhook secret in `RAZORPAY_WEBHOOK_SECRET`. Turn on automatic capture. Live mode needs its own keys and its own webhook.

**WhatsApp:** follow `WHATSAPP_SETUP.md`. `WHATSAPP_API_VERSION` is `v26.0`.

## Part 2b. Google Cloud (address search and "Use current location")

Optional. Without it the address form still works: customers type the area and PIN, and city and state fill from the PIN list built into the site. Do this once.

1. Go to console.cloud.google.com, sign in, and **create a project** (for example "BRHMA store").
2. **Billing**: link a billing account to the project. Google requires it even for the free monthly allowance.
3. **APIs & Services > Library**: enable **Places API (New)** and **Geocoding API**. Make sure you pick "Places API (New)", not the older "Places API".
4. **APIs & Services > Credentials > Create credentials > API key**. Then open the key and set:
   - **API restrictions**: Restrict key > tick only *Places API (New)* and *Geocoding API*.
   - **Application restrictions**: leave "None". The key is used from Vercel's servers, whose addresses change, so website or IP restrictions would break it. It never goes to a browser, so API restrictions are the protection.
5. **Cap the spend**: APIs & Services > Places API (New) > **Quotas & system limits**: set a daily limit on requests (for example 2,000 a day for autocomplete and details; do the same on Geocoding). Then Billing > **Budgets & alerts**: create a monthly budget (for example ₹1,000) with alerts at 50%, 90% and 100%. A budget only warns; the quota is what stops the spend.
6. In Vercel > Settings > Environment Variables add **`GOOGLE_MAPS_API_KEY`** (all environments) and **redeploy**.
7. Check: open checkout on your phone, tap **Use current location**, and type three letters in Area.

Costs: lookups run only on the checkout screen, after 3 typed letters and a pause, and each address entry is one billing session. Check Google's current price list (Maps Platform pricing) before launch; free monthly allowances have changed before.

In Admin > Settings > Payments and delivery, **Cash on delivery ONLY for these PIN codes** takes your list of COD PINs (paste thousands if needed; `79*` means a whole region). When it has entries, COD is offered only for those PINs on both the product-page PIN checker and checkout, and every other PIN pays online. Leave it empty to allow COD everywhere. You can also list PIN codes you do not deliver to, PIN codes where cash on delivery is off, and turn on **Require prepaid when address is flagged**.

## Part 3. Admin dashboard

Open `https://YOUR-DOMAIN/admin` and sign in with the owner email and password. Do these in order.

### 1. Settings > Payments and delivery, then Save

| Setting | Starts as | What to do |
|---|---|---|
| Order number prefix | BR | Keep or change (letters) |
| Shipping fee (₹) | 99 | Your real fee |
| Free shipping from (₹) | 2999 | One ₹3,100 pair ships free at this value |
| Cash on delivery is on | On | Keep it **off** until WhatsApp works |
| COD charge (₹) | 100 | Your charge, or 0 |
| COD upfront % | 0 | 0 = all on delivery, with a WhatsApp code. Above 0 = that share is paid online, **no code** |
| Confirm 0% COD orders with a WhatsApp code | On | Keep on |

### 2. Settings > Business details, then Save
Replace every [BRACKET] (the legal company name is already filled): registered address, customer care email and phone, GSTIN, return window, exchange window (7), refund days, return shipping sentence, dispatch days, delivery days, court city and state, Grievance Officer name, email and phone, and the policy date. These fill the footer and legal pages.

### 3. Inventory (required)
Stock starts at **0**, so every size shows sold out. Enter real stock for each size, then press **Save stock** on each product. Every product page says "Only 100 pieces": keep each style at 100 or fewer in total.

### 4. Products
Check name, price, photos and description. Open **Story and design details** and check: Element colour (Buy now button), Limited drop line, Fabric, and Wash and care. Check the waist and fly line under Product details.

### 5. Legal pages
Read all seven. Have a lawyer check them.

### 6. Home & story pages, and Home sections (optional)
**Home & story pages:** change the banner photos (one wide, one tall), the words and the gallery photos on the home page, and the words on Our Story (with up to four optional photos). Press Save for each page. The live page can take about a minute to change. "Use original" puts one item back. Give staff the "Home & story pages" permission to let them edit.
**Home sections:** hide or reorder home sections.

### 7. Discounts (optional)
Create codes: percent or flat, minimum order, maximum uses, expiry.

### 8. Settings > Team and roles (owner only)
Add a role, then add staff with a User ID and a password of 10 or more characters. Suggested:

| Role | Tick |
|---|---|
| Order desk | Orders, Customers, Messages, Abandoned, Inventory |
| Catalogue | Products, Inventory, Media, Collections, Tags, Colours, Home & story pages, Home sections |
| Marketing | Dashboard, Analytics, Discounts |

Give **Delete orders permanently** to no one unless needed. Set the final domain first: staff logins are tied to it.

### Daily order steps
Orders > open order > **Packed** > **Mark shipped** (courier, tracking number, link; the customer is emailed) > **Out for delivery** > **Delivered** > **COD collected** for cash orders. To cancel use **Cancel order** (stock returns once). Refund the money in Razorpay or your bank first, then press **Mark refunded**.

The shop does not make GST invoices, book couriers or send refunds.

## Part 4. Test before taking real money

Run these on your deployed site with **Razorpay test keys**:

- [ ] Sign in to `/admin`; open every tab.
- [ ] Change one setting, save, reload: it stays.
- [ ] Upload one image in Media; edit one product.
- [ ] Pay online with a test payment: success page, order in admin, stock down by one, emails arrive.
- [ ] Razorpay's webhook log shows success.
- [ ] COD with your own phone: the WhatsApp code arrives and places the order.
- [ ] Ship that order and mark it delivered; track it on `/track`.
- [ ] Cancel a test order: stock returns once.
- [ ] Address: tap Use current location (phone), then type an area and pick a suggestion; place a test COD order with the PIN of another city to see the "Check this address" notice in Admin > Orders.
- [ ] Create a staff user with one tab and check the others are blocked.

The longer list is in `DEPLOYMENT.md`. Only after it passes, switch to live Razorpay keys, add the live webhook, redeploy and make one small real purchase.

## Microsoft Clarity (session recordings) and Visitors tab
1. Go to https://clarity.microsoft.com and sign in with a Microsoft, Google or Facebook account. Click New project, name it BRHMA, enter https://brhma.store, category Shopping/Retail.
2. Open the project, Settings > Overview, and copy the Project ID (a short code of letters and numbers, e.g. k3x9abc12d).
3. In Admin > Settings > Microsoft Clarity paste it and save. Leave empty to switch recordings off.
4. In Clarity: Settings > Masking > choose Relaxed. Note: Clarity always hides what people type into input boxes, so typed names and phones will not show in the video. Use the Visitors tab to see who a visitor is.
5. Optional: open Recordings in Clarity, copy that page's address and paste it in Settings > Recordings page address, so Watch recording opens it directly.
6. In Admin > Visitors click Watch recording: it opens Clarity and copies the visitor id. In Clarity choose Filters > Custom ID and paste it.
Recordings expire after about 30 days. Give staff the "Visitors" permission in Team roles.

## Prepaid discount and free COD shipping
Admin > Settings > Pricing: set a prepaid discount (rupees or percent) with a minimum order value, and turn on free shipping for COD so checkout shows no surprise shipping.

## Order risk and cash on delivery by PIN (Admin > Settings > Order risk)
Start in **Shadow** mode for a week: every checkout is judged and recorded (Admin > Risky checkouts), customers see nothing. Then switch to **On**.
Cash on delivery by PIN uses, in this order: the lists "COD off PINs" and "COD allowed PINs" (Settings > Payments and delivery), then Shadowfax if you add these in Vercel > Settings > Environment Variables (then redeploy):
- `SHADOWFAX_API_TOKEN` = your Shadowfax token (required to switch it on; never paste it into code or chat)
- `SHADOWFAX_ENV` = `production` for real checkout (default is `staging`; staging and production tokens differ)
- `SHADOWFAX_SERVICE` = default `customer_delivery`; confirm the right value with Shadowfax
- `SHADOWFAX_TIER` = optional
- `SHADOWFAX_ENFORCE` = `1` only if you also want to block every order to PINs it cannot serve
- `RISK_IP_SALT` = any long random text, set once (keeps the IP hashes stable)
Shadowfax's serviceability answer has no cash on delivery field: a PIN it does not list gets no COD, a listed PIN keeps COD. See RISK_UPDATE_NOTE.md.
