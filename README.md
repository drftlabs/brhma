# BRHMA store

**One origin. Infinite energy.** The BRHMA shop: your Home, Product and Our Story designs, with checkout, Razorpay, cash on delivery with a WhatsApp code, order tracking, legal pages, analytics and an admin panel.

Next.js 15 (App Router, JavaScript) · Supabase · Razorpay · Resend · WhatsApp Cloud API.

- **Put it online:** [DEPLOYMENT.md](DEPLOYMENT.md)
- **Supabase, Vercel and admin settings:** [SETTINGS_GUIDE.md](SETTINGS_GUIDE.md)
- **Set up the WhatsApp code:** [WHATSAPP_SETUP.md](WHATSAPP_SETUP.md)

## Run on your computer

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```

Without Supabase keys the shop pages show the five sample products so you can look around. Checkout, tracking, accounts and admin need Supabase.

## Environment variables

Never commit real keys. `.gitignore` excludes `.env*` (only the empty `.env.example` is kept). Only names starting with `NEXT_PUBLIC_` reach the browser.

| Variable | What it is | Where to find it |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Your live address, with `https://` | Your domain, or the Vercel address while testing |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address | Supabase > Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The **publishable** key, `sb_publishable_...` | Supabase > Project Settings > API Keys |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** key, `sb_secret_...`. Full database access, server only | Same page (secret keys) |
| `RAZORPAY_KEY_ID` | API key ID | Razorpay > Account & Settings > API Keys. Start with Test mode |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | The same key ID | Same value |
| `RAZORPAY_KEY_SECRET` | **Secret** | Shown once when the key is created |
| `RAZORPAY_WEBHOOK_SECRET` | **Secret** you choose | The secret you type when adding the webhook |
| `RESEND_API_KEY` | **Secret** | resend.com > API Keys |
| `EMAIL_FROM` | Sender, e.g. `BRHMA <orders@yourdomain.com>` | An address on a domain verified in Resend |
| `ADMIN_NOTIFY_EMAIL` | Gets new-order and message alerts | Your inbox |
| `WHATSAPP_TOKEN` | **Secret** permanent system-user token | Meta Business Settings > System users |
| `WHATSAPP_PHONE_ID` | Phone number ID (not the Business Account ID) | Meta app > WhatsApp > API Setup |
| `WHATSAPP_TEMPLATE` | Template name, `cod_otp` | WhatsApp Manager > Message templates |
| `WHATSAPP_TEMPLATE_LANG` | Template language, `en` | Same place. It must match exactly |
| `WHATSAPP_ADDRESS_TEMPLATE` | Optional. Name of the address-confirm template, `address_confirm` | WhatsApp Manager (see WHATSAPP_SETUP.md) |
| `GOOGLE_MAPS_API_KEY` | Optional. Google key for address search and location | Google Cloud (SETTINGS_GUIDE.md Part 2b). Server only |
| `WHATSAPP_API_VERSION` | Meta Graph API version, `v26.0`. Update it before Meta retires it | Meta's Graph API changelog |
| `OTP_TEST_MODE` | `1` shows the code on screen and sends nothing | Testing only. **Leave empty in production** (it is also ignored on Vercel production and with a live Razorpay key) |
| `WHATSAPP_VERIFY_TOKEN` | Any long random text | You make it up; type the same in Meta's webhook form |
| `WHATSAPP_APP_SECRET` | **Secret.** Optional, checks webhook signatures. Recommended | Meta app > App settings > Basic |

## Folders

| Folder | What is inside |
|---|---|
| `components/pages/` | **Your designs:** Home, Product and Our Story, converted to React. `site.css` holds their styling |
| `components/store/` | Bag, checkout, WhatsApp pop-up, tracking, policy pop-ups, footer, analytics |
| `components/admin/` | Admin screens |
| `app/` | Pages and API routes |
| `lib/` | Prices, validation, payments, messages, permissions, legal text |
| `supabase/` | Database files |
| `public/products/` | The 35 product photos |
| `preview/` | `npm run preview:html` builds `brhma-preview.html`, the shop front in one file with stand-in checkout (no server, payment or messages) |
| `tests/` | `npm test` (code) and `database.sql` (database) |

Theme colours, fonts and corner sizes for pop-ups, plain pages and admin are in `app/theme.css`.

## Where content comes from

| You change | In admin |
|---|---|
| Name, price, photos, description, element, Hindi watermark, zoom points | Products |
| Stock and sizes | Inventory |
| Home section order and visibility | Home sections |
| Home banner, home page words and photos, Our Story words and photos | Home & story pages |
| Shipping, COD charge, upfront %, WhatsApp code on/off | Settings |
| Business name, GSTIN, grievance officer (footer and legal pages) | Settings |
| Policy wording | Legal pages |

Some brand wording inside the three designed pages is part of the design (for example the Our Story text, the home fit notes, "How to wear" and the size guide). Change it in `components/pages/`.

For new products, upload 4:5 front-view photos. The zoom points and the header's automatic light/dark colour were tuned for the five Drop 01 photos; new products use neutral defaults until you edit the zoom points.

## Rules the server enforces

- Prices, discounts, charges and stock are recalculated on the server. The browser's numbers are never trusted.
- A 0% upfront COD order is not created without a verified WhatsApp code (when that setting is on). One code places one order.
- Codes are stored only as hashes, expire in 10 minutes and allow 5 tries.
- Payment is accepted only with a valid Razorpay signature. The browser check and the webhook can both arrive; stock is taken once.
- Row Level Security is on for every table. Orders, customers, messages, codes, events and admin records are not readable from the browser.
- Every admin API checks the signed-in user's permission.
- A COD order never shows as paid until the cash is marked as collected.

## What has and has not been tested

Tested while building:
- `npm run build` succeeds.
- 14 code tests pass (`npm test`): totals, discounts, stock checks, validation, OTP tokens, Razorpay signatures, order steps, admin input, permissions, statistics, CSV and legal text.
- SQL files 001 to 005 ran twice in a row, including without Supabase's old automatic table permissions, on a local PostgreSQL 16 with small stand-ins for Supabase's sign-in and storage tables. `tests/database.sql` passed: one-time stock deduction and return, no overselling, discount limit, rate and OTP limits, and anonymous access rules.
- Without Supabase keys: shop pages load in a headless browser at phone and desktop widths; the gallery, bag and checkout pop-up open.

**Not tested:** a complete order from start to finish; the admin screens in use; a real Supabase project; real or test-mode Razorpay; real WhatsApp, Resend or PIN lookup; storage uploads; real phones and Safari. Work through the test list in DEPLOYMENT.md before taking money.

## Known limits and choices to confirm

- **The build brief arrived cut off** part-way through section 7.2 (Dashboard, at the range picker). Dashboard contents, analytics, abandoned checkouts, the other admin sections and any later sections were built from the references in sections 0 to 7.1. Compare them with the rest of your brief.
- **Placeholders to decide:** shipping ₹99, free from ₹2,999 (applies to online and COD alike, so one ₹3,100 pair ships free), COD charge ₹100, order prefix `BR`.
- One reminder email per abandoned checkout. Nothing is sent automatically.
- The shop does **not** create GST invoices, book couriers or send refunds. Issue invoices with your accounting tool, enter courier details by hand and refund from Razorpay or your bank, then mark it in admin.
- A colour picker is not part of the designed product page (each Drop 01 style has one colourway), so the colour list is stored but not offered to shoppers.
- If two people pay for the last piece at the same moment, the second order is still recorded (money has moved) and flagged **stock short** for you to refund or restock.
- Collections, tags and compare price are managed in admin but not displayed by these designs.
- **Next.js version:** the brief asked for Next.js 14. It was upgraded to **15.5.29** (with React 19) because no 14.x release fixes its listed security advisories. `npm audit --omit=dev` showed no known vulnerabilities on 1 Dec 2026. Check it again before launch and every month.

## Before launch

- [ ] Fill every `[BRACKET]` in Admin > Settings.
- [ ] Check the **waist and fly** wording (product details) and the **wash and care** text on all five products with the maker. Both were written from the photos; the zip fly and the care steps are assumptions.
- [ ] Each product page says **Limited drop · Only 100 pieces**. Make or sell no more than 100 of each style: keep the stock across sizes within that, and do not restock. Change or clear the line in Admin > Products if this is not true. The shop does not count it for you.
- [ ] Confirm the fabric line and the size guide numbers against a physical sample.
- [ ] Confirm the **7-day replacement** promise (Admin > Settings, exchange days) and that the Replacement, Returns and Refund policies agree with it.
- [ ] Have a lawyer check all seven policies. They are drafts, not legal advice.
- [ ] Ask your CA about GST, invoices and how prices must be shown (including MRP and package labelling).
- [ ] Amendments to the Consumer Protection (E-Commerce) Rules take effect on **1 January 2027**. Ask your lawyer about National Consumer Helpline registration, the yearly dark-pattern self-audit certificate, the prior-price rule for discounts, country-of-origin details and the invoice rule.
- [ ] Set real stock in Admin > Inventory (it starts at 0, so everything shows as sold out).
