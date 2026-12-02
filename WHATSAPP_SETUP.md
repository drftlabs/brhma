# WhatsApp setup for the cash on delivery code

The shop sends a 4-digit code with an **Authentication** template through the WhatsApp Cloud API. Meta renames menus often; if a name differs, follow [Meta's current Cloud API guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started).

## Before you start
- A Meta Business portfolio with your legal business details.
- A phone number that can receive an SMS or call. Use one not already active in the WhatsApp or WhatsApp Business app (or follow Meta's current migration or coexistence rules).
- Your website live, showing the brand name and, in the footer, **"BRHMA is a brand of [Legal Company Name]"**. The shop's footer does this from Admin > Settings.

## 1. Create the app
1. Go to developers.facebook.com > My Apps > **Create App**.
2. Choose the WhatsApp / business use case and connect your Business portfolio.
3. Add the **WhatsApp** product to the app.

## 2. Add your real number
1. In the app open WhatsApp > **API Setup**. Meta gives a test number; it sends only to numbers on its allowed list.
2. Choose **Add phone number**, enter your business profile and display name, and verify the number.

## 3. Copy the two IDs (they are different)
- **Phone number ID** → `WHATSAPP_PHONE_ID`. The shop uses this.
- **WhatsApp Business Account ID** → keep for your records and for managing templates. Putting it in `WHATSAPP_PHONE_ID` causes error 100.

## 4. Create the template
1. WhatsApp Manager > Message templates > **Create template**.
2. Category: **Authentication**.
3. Name: `cod_otp`. Language: **English** (code `en`). If you pick English (US), set `WHATSAPP_TEMPLATE_LANG=en_US`.
4. Code delivery: **Copy code**. Meta writes the message text; you can add the security line and a 10-minute expiry note.
5. Submit and wait for **Approved**.

The shop sends the code twice in each request: as the body value and as the button value (`sub_type: url`, index `0`).

## 5. Permanent token
1. Meta Business Settings > Users > **System users** > add a system user (Admin).
2. **Assign assets:** give it your **app** and your **WhatsApp account**, with **full control**.
3. **Generate new token** for your app. Expiry: **Never**.
4. Tick **whatsapp_business_messaging** and **whatsapp_business_management**.
5. Copy it once into `WHATSAPP_TOKEN` in Vercel. Do not use the temporary token from API Setup. If it ever leaks, revoke it and make a new one.

## 6. Payment method
Add a payment method to the WhatsApp account in WhatsApp Manager. Authentication messages are charged; check Meta's current India rate.

## 7. Display name approval
- It must match your brand and what your website shows ("BRHMA").
- The website should show the link between brand and company ("BRHMA is a brand of [Legal Company Name]").
- Avoid generic words, slogans, extra punctuation, or all capitals unless that is how the brand is written. BRHMA is the brand's own spelling; keep it consistent everywhere.
- Complete Meta business verification if asked.

## 8. Delivery reports (webhook)
1. App > WhatsApp > Configuration.
2. Callback URL: `https://YOUR-DOMAIN/api/whatsapp/webhook`
3. Verify token: the same text as `WHATSAPP_VERIFY_TOKEN`.
4. Verify and save, then **subscribe to the `messages` field**.
5. Put the app secret (App settings > Basic) in `WHATSAPP_APP_SECRET` so the shop rejects forged reports.
6. Make sure the app is subscribed to your WhatsApp Business Account and is in Live mode. Meta may ask for a privacy policy link: `https://YOUR-DOMAIN/policies/privacy`.

Each order page in admin then shows whether the code to that phone was sent, delivered, read or failed.

## 9. Test
1. On your computer, `OTP_TEST_MODE=1` shows the code on screen and sends nothing.
2. Then clear it, redeploy and place a COD order with your own phone.

## Errors
The shopper sees a reference such as `WA-131037`. The details are in Vercel > Logs.

| Code | Meaning | Fix |
|---|---|---|
| 190 | Token invalid or expired | Create the never-expiring system user token again |
| 100 | Bad request or wrong ID | Check the **Phone number ID**; check the template has a Copy code button |
| 10 | No permission | Assign the WhatsApp account to the system user with full control; check both permissions |
| 131030 | Recipient not in allowed list | You are on the test number: add the recipient, or use your real number |
| 131037 | Display name not approved | Finish display name approval (section 7) |
| 132001 | Template or language not found | Name `cod_otp`, language must match exactly, status Approved |
| 131042 | Payment problem | Add or fix the payment method |
| 131047 | 24-hour window | Make sure an approved **template** is being used |
| 130429 | Rate limit | Wait and retry; check your messaging limit |

The shop also limits codes: one every 30 seconds and five an hour for each number. If sending fails, that attempt is removed so the shopper is not locked out.

## Address confirmation message (new)
Admin > Orders > a flagged order has a button that asks the customer on WhatsApp to confirm their address. This needs a **second template**:

- Name: `address_confirm` (or set `WHATSAPP_ADDRESS_TEMPLATE` in Vercel to another name). Language: same as the code template.
- Category: **Utility**. Body (three variables):
  `Hi {{1}}, thank you for your BRHMA order {{2}}. Please confirm this delivery address: {{3}}. Reply YES if it is correct, or send us the correct address here.`
- Add sample values for {{1}}, {{2}}, {{3}} when Meta asks. Wait for Approved.
- The shop only sends the message. Replies arrive in your WhatsApp Business app or WhatsApp Manager inbox; the shop does not read them. Until the template is approved the button shows Meta's error (132001).
