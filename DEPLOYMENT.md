# Put the BRHMA store online

For every Supabase, Vercel and admin setting, see [SETTINGS_GUIDE.md](SETTINGS_GUIDE.md).

You need: a GitHub account, [Supabase](https://supabase.com), [Vercel](https://vercel.com), [Razorpay](https://razorpay.com), [Resend](https://resend.com), a domain, and Meta for WhatsApp. Check each provider's current plans before launch, including whether the free plan allows commercial use.

## 1. GitHub

1. Create a **private** repository, for example `brhma-store`.
2. Unzip the project, then in that folder:
   ```bash
   git init
   git add .
   git commit -m "BRHMA store"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/brhma-store.git
   git push -u origin main
   ```
   Uploading in the browser also works. Include the hidden files `.gitignore` and `.env.example`. Never upload a filled-in `.env` file.

## 2. Supabase

1. Create a project. Choose an India region (Mumbai) if offered. Save the database password.
2. Open **SQL Editor**. Paste and run each file, one at a time, in this order:
   1. `supabase/schema.sql`
   2. `supabase/migrations/001_functions.sql`
   3. `supabase/migrations/002_security.sql`
   4. `supabase/migrations/003_storage.sql` (creates the public `media` bucket)
   5. `supabase/migrations/004_seed.sql` (settings, five products, home sections, legal page rows)
   6. `supabase/migrations/005_grants.sql` (required: table permissions)

   They are safe to run again and do not overwrite your edits.
3. **Authentication > Sign In / Providers > Email:** keep **Confirm email ON**. The Account page shows guest orders by email only after the address is confirmed; switching this off would let someone see another person's orders.
4. Keep new sign-ups allowed (customer accounts need it). Signing up never gives admin access.
5. **Authentication > URL Configuration:** set Site URL to your address and add `https://YOUR-DOMAIN/auth/callback` to Redirect URLs.
6. For reliable sign-in emails, add your own SMTP (Resend offers it) under Authentication > Emails.
7. **Create the owner:** Authentication > Users > Add user (your email, strong password, auto-confirm on). Then edit the email in `supabase/create-owner.sql` and run it in the SQL Editor. The first admin ever added is the owner.
8. Copy the project URL, the publishable key (`sb_publishable_...`) and a secret key (`sb_secret_...`) from Project Settings > API Keys.

If you edit the sample catalogue in `lib/seed-products.json` before the first setup, run `npm run seed:sql` to rebuild `004_seed.sql`.

## 3. Vercel

1. **Add New > Project**, import the repository. Framework: Next.js. Leave the build settings as they are.
2. Add every variable from `.env.example` (see the README table). Keep Razorpay on **test** keys for now.
3. Deploy.
4. **Settings > Domains:** add your domain and follow the DNS instructions.
5. Set `NEXT_PUBLIC_SITE_URL` to the final address and **redeploy**. `NEXT_PUBLIC_` values are fixed at build time.

> Decide the domain before creating staff logins. A staff User ID is stored as `userid@staff.yourdomain.com`; changing the domain later means those staff cannot sign in until you recreate them.

> Replacing the Supabase secret key invalidates WhatsApp codes and confirmation-page links that are still open. Orders are not affected.

Choose a Vercel function region close to your Supabase region.

## 4. Razorpay

1. Test mode > Account & Settings > API Keys > generate. Put the key ID in both key ID variables and the secret in `RAZORPAY_KEY_SECRET`.
2. Account & Settings > **Webhooks** > add:
   - URL: `https://YOUR-DOMAIN/api/razorpay/webhook`
   - Secret: a long random text, also saved as `RAZORPAY_WEBHOOK_SECRET`
   - Events: **payment.captured** and **order.paid**
3. In payment capture settings, choose **automatic capture**.
4. To go live: finish Razorpay's activation (it reviews your website and policies), create **live** keys, add the webhook again in live mode, update Vercel and redeploy.

## 5. Resend

1. Add and verify your sending domain (add the DNS records it shows).
2. Create an API key. Set `EMAIL_FROM` to an address on that domain.

If email fails, orders still go through. Check the Vercel logs for "Email failed".

## 6. WhatsApp

Follow [WHATSAPP_SETUP.md](WHATSAPP_SETUP.md). Until it is ready, either set `OTP_TEST_MODE=1` on a local or preview deployment, or switch cash on delivery off in Admin > Settings. Do not switch off the code check for a live 0% COD shop unless you accept unverified orders.

## 7. First sign-in

1. Open `/admin` and sign in.
2. Settings: business details, shipping, COD.
3. Inventory: real stock for each size.
4. Settings > Team & roles: add roles and staff (User ID and password, no email needed).

## 8. Test list (use Razorpay test mode)

- [ ] Phone about 360px wide: home, product, gallery swipe, bag, checkout. No sideways scroll.
- [ ] A PIN code fills city and state; both stay editable. Every field is required.
- [ ] Online payment succeeds: success page, both emails, stock goes down by exactly the quantity.
- [ ] Close the Razorpay window: order stays "pending payment", bag is kept, and after 30 minutes it appears in Abandoned.
- [ ] Close the browser tab right after paying: the webhook still confirms the order, once.
- [ ] Razorpay's webhook log shows successful deliveries.
- [ ] 0% COD: code arrives on WhatsApp; wrong code shakes and clears; the 4th digit places the order with no button. Test paste and resend.
- [ ] COD upfront 20%: pays 20% online, no code, shows "COD part-paid".
- [ ] COD off: the option disappears.
- [ ] Discount code: percent, flat, minimum, expiry, usage limit.
- [ ] Sold-out size cannot be bought.
- [ ] Admin: pack, ship with courier + AWB + link (email arrives), out for delivery, delivered, COD collected.
- [ ] Cancel an order: stock returns once, email arrives. Mark refunded after refunding.
- [ ] Track order with number + email and number + phone; wrong details show nothing.
- [ ] Policy pop-ups: Esc, outside click, close button; `/policies/terms` opens directly.
- [ ] Account: sign up, confirm email, see orders, save a wishlist item.
- [ ] Staff with one tab cannot open other tabs, by link either.
- [ ] Media upload, product edit, home section order, a Home & story pages edit (check it appears within about a minute).
- [ ] Dashboard and analytics numbers match your test orders.
- [ ] `OTP_TEST_MODE` is empty in production.

## Problems

| What you see | Check |
|---|---|
| Every size crossed out | Admin > Inventory: stock is 0 |
| "Something went wrong" at checkout | Vercel > Logs. Usually a missing variable or a SQL file not run |
| Sign-in works but admin says no access | `create-owner.sql` not run for that email, or the user is switched off |
| Paid in Razorpay but order pending | Webhook URL, secret and events; the live/test keys must match |
| Staff cannot sign in | `NEXT_PUBLIC_SITE_URL` changed after the user was created |
| Account link in email fails | The redirect URL in Supabase |

## Page caching (keeps Vercel function usage low)
- Public pages are cached and rebuilt in the background at most once a minute. Admin edits usually show in 1 to 3 minutes. After a quiet spell, the first visitor can still get the old copy; refresh once.
- Checkout still reads prices, stock and COD rules directly from the database.
- The build now reads the catalogue. Set the Supabase variables and run SQL 001 to 005 before deploying, or the build can fail.
- Do not add `force-dynamic`, `cookies()` or `headers()` to `app/(store)/layout.js`.
- To check: open DevTools > Network, reload a public page twice and look for `x-vercel-cache: HIT` (or STALE).

