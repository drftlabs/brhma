// Default legal text. Admin > Legal pages can replace any of these.
// {{names}} are filled from Admin > Settings. These are drafts: have a lawyer check them before launch.

const HEAD = `Effective date: {{policy_date}}

{{business_name}} is a brand operated by {{legal_name}} ("{{business_name}}", "we", "us"), {{address}}. GSTIN: {{gst_number}}. Email: {{contact_email}}. Phone: {{contact_phone}}.`;

export const DEFAULT_POLICIES = [
  { slug: 'terms', title: 'Terms & Conditions', body: `${HEAD}

## 1. About these terms
These terms apply when you browse this website or buy from it. This document is an electronic record under the Information Technology Act, 2000 and the rules made under it, and needs no physical or digital signature. It is published as required by the applicable Information Technology rules and the Consumer Protection (E-Commerce) Rules, 2020, as amended. By using the website or placing an order you agree to these terms, our Privacy Policy and the other policies linked in the footer. Nothing here limits any right you have under the Consumer Protection Act, 2019.

## 2. Who can order
You must be at least 18 and able to enter into a binding contract. If you are under 18, a parent or guardian must place the order. We currently deliver only within India.

## 3. Products and prices
- Prices are in Indian Rupees. The order summary shows the item price, any discount, shipping, any cash on delivery charge and the total before you pay.
- We try to show colours and details accurately. Screens and lighting differ, so small differences can appear. This does not affect your rights if a product does not match its description.
- Stock is limited and is confirmed only when your order is confirmed.
- If a price or description is clearly wrong because of an error, we may cancel the affected order and refund everything you paid.

## 4. Orders
An order is confirmed when payment is verified, or, for cash on delivery, when the required confirmation or advance payment is complete. We may refuse or cancel an order for lack of stock, an address we cannot serve, suspected fraud or misuse, or an obvious error. If we cancel, we refund any amount you paid.

## 5. Payments
Online payments are processed by Razorpay. UPI, card, net banking and wallet details are entered on Razorpay's secure checkout. Your card details never reach or get stored on our servers. Razorpay's terms and privacy policy also apply.

## 6. Cash on delivery
- A cash on delivery charge, shown at checkout, may apply and is included in the total.
- We may ask you to confirm the order with a code sent to your WhatsApp number, or to pay part of the total online in advance. The balance is payable on delivery.
- We may stop offering cash on delivery for any order or address where there has been misuse, such as repeated refusal to accept delivery.
- On some orders we ask for a small advance (shown at checkout, currently Rs 99) to offer cash on delivery. It is paid online, deducted from your total, and the balance is paid on delivery. If we cancel the order before dispatch, the advance is refunded. If the order is refused or not accepted at delivery after dispatch, the advance is kept to cover shipping and handling costs.

## 7. Discount codes
Each code has its own conditions, which may include a minimum order value, an expiry date and a limit on uses. Codes cannot be exchanged for cash and cannot be combined unless we say so.

## 8. Communication
By placing an order you agree to receive order, delivery and support messages by email, phone, SMS and WhatsApp, including a confirmation code for cash on delivery. These are service messages. Marketing messages are sent only with separate consent, which you can withdraw at any time.

## 9. Accounts and acceptable use
Keep your sign-in details private. Do not misuse the website, attempt unauthorised access, place false orders, scrape content, upload harmful code or break any law while using it.

## 10. Intellectual property
The {{business_name}} name, logo, designs, photographs, artwork and text belong to us or our licensors. Do not copy or use them commercially without written permission.

## 11. Liability
To the extent the law allows, we are not liable for indirect or consequential loss, and our total liability for an order is limited to the amount paid for it. This does not exclude liability that cannot be excluded by law. We are not responsible for delays caused by events outside our reasonable control.

## 12. Law and disputes
Indian law applies. Courts at {{jurisdiction}} have jurisdiction, without affecting your right to approach a consumer commission or other forum available to you under law.

## 13. Changes
We may update these terms. The version shown when you place an order applies to that order.

## 14. Complaints
Grievance Officer: {{grievance_name}}, {{grievance_email}}, {{grievance_phone}}. See Grievance Redressal for timelines.` },

  { slug: 'privacy', title: 'Privacy Policy', body: `${HEAD}

## 1. Scope
This policy explains what personal data we collect, why, and your choices. It is written with the Information Technology Act, 2000, the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011, and the Digital Personal Data Protection Act, 2023 and Rules, 2025, whose main obligations are being brought into force in phases, in mind.

## 2. What we collect
- Contact and delivery data: name, email, phone number, address, landmark, city, state and PIN code.
- Order data: items, sizes, amounts, discount codes, payment method and status, delivery and tracking details.
- Account data: sign-in email and wishlist, if you create an account.
- Location, only if you tap "Use current location" at checkout. We use it once, to fill in and check your delivery address. Your browser asks you first, and the page never asks for it by itself. If you place the order, the pinned coordinates are kept with the order to check and deliver it.
- Messages you send us, including complaints.
- Cart and checkout data: if you enter your contact details at checkout and do not finish, we save them with your bag.
- Device and usage data: pages viewed, bag and checkout events, referring site, campaign source, device type, approximate location from network information, time spent, and random session and visitor identifiers.
- A scrambled (salted, hashed) form of your network address (IP address), your order details and your order history with us, used to check orders for fraud and repeat patterns. We do not store the raw IP address for this.
- WhatsApp delivery status for confirmation codes. We store only a scrambled (hashed) form of each code.

We do not collect or store your card number, CVV, UPI PIN or net banking password. Razorpay handles payments.

## 3. Why we use it
To take, confirm, deliver and support your order; verify cash on delivery; prevent fraud and misuse; send service messages; keep tax and accounting records; remind you about a bag you left at checkout; answer complaints; and understand and improve how the website works. We send marketing only with your consent.

## 4. Consent
By giving your details and placing an order you consent to this use, including service messages by email, phone, SMS and WhatsApp. You may withdraw consent by writing to {{contact_email}}. Withdrawal does not affect earlier use, and we may still keep or use data where the law requires it or where it is needed to finish an order.

## 5. Who we share it with
We do not sell your personal data. We share only what is needed with: Razorpay (payments); our hosting and database providers (such as Vercel and Supabase); our email provider (such as Resend); Meta's WhatsApp Business Platform (messages); Google (address search and location lookup: the area text you type or the coordinates you share are sent to Google Maps Platform to find your address); delivery partners; professional advisers; and authorities where the law requires it. Some providers may process data outside India, subject to applicable law.

## 6. Cookies and analytics
We use your browser's storage to keep your bag, remember checkout details on your own device and keep you signed in. We run our own first-party analytics with random identifiers to count visits, bag additions, checkouts and purchases. If the shop has turned on the Meta Pixel, Meta may also set advertising cookies to measure and improve our ads. If the shop has turned on Microsoft Clarity, it records how the site is used (clicks, scrolling and the text typed into forms, except passwords, one-time codes and payment details) so we can fix confusing pages. Microsoft holds these recordings for about 30 days. We keep our random visitor identifier separate from your personal details. We send your order confirmation and shipping updates on WhatsApp to the number you give us. If you tick the box at checkout, we may also send one WhatsApp reminder about an unfinished bag; reply STOP to opt out. You can clear browser storage at any time; some features may then reset.

## 7. How long we keep it
We keep order and invoice records for as long as tax, accounting and consumer laws require. Confirmation code records, incomplete checkouts and usage data are kept only as long as needed for the purposes above and then deleted or anonymised.

## 8. Security
We use encrypted connections, restricted staff access and database access rules. No system is perfectly secure. If a personal data breach occurs, we will notify those affected and the authorities as the law requires.

## 9. Your rights
You may ask to access, correct, update or delete your personal data, withdraw consent, nominate a person where the law provides for it, and raise a grievance. Write to {{contact_email}}. We may need to verify your identity, and we may keep data the law requires us to keep.

## 10. Children
This website is not meant for children to order from. We do not knowingly collect data from anyone under 18 without consent from a parent or guardian.

## 11. Contact
Grievance Officer: {{grievance_name}}, {{grievance_email}}, {{grievance_phone}}, {{address}}.` },

  { slug: 'shipping', title: 'Shipping Policy', body: `${HEAD}

## Where we deliver
We deliver within India, to PIN codes served by our delivery partners. If we cannot serve your address, we will cancel the order and refund anything paid.

## Charges
Any shipping fee, free-shipping offer and cash on delivery charge are shown in the order summary before you pay.

## Timelines
- Orders are usually dispatched within {{dispatch_days}} business days after confirmation.
- Delivery usually takes {{delivery_days}} business days after dispatch.
- These are estimates. Remote areas, holidays, weather, restrictions and courier delays can add time. If we expect a major delay, we will tell you, and you may ask to cancel before dispatch.

## Tracking
When your order ships we email the courier name, tracking number and tracking link. You can also use Track order in the footer with your order number and the email or phone used for the order.

## Delivery
Give a complete address, landmark and a reachable phone number. If a parcel looks opened or damaged, record it and, where possible, tell the courier before accepting it. Report damage, a wrong item or a missing item to {{contact_email}} within 48 hours of delivery with photos or an unboxing video if you have one. This helps us act quickly and does not take away your legal rights.

## Failed delivery
If delivery fails because the address or phone number is wrong, or the parcel is refused, it may return to us. We will contact you about sending it again or a refund. Where the law allows, actual shipping costs may be deducted.` },

  { slug: 'returns', title: 'Returns Policy', body: `${HEAD}

## Return window
You may ask to return an item within {{return_days}} days of delivery.

## Condition
The item must be unworn, unwashed and unaltered, with original tags and packaging. Trying it on indoors for fit is fine.

## How to request
Email {{contact_email}} or use the Contact form with your order number, the item, size and reason. Wait for our confirmation and return instructions before sending anything.

## Return shipping
{{return_shipping}}. If the item is defective, damaged, wrong or not as described, we bear the return cost.

## Inspection and refund
We check the item after it reaches us. If approved, we refund it as set out in the Refund & Cancellation Policy. If we cannot approve it, we explain why and arrange to send it back.

## Defective or wrong items
We will not refuse to take back goods that are defective, spurious, not as described or delivered late beyond the stated time, as provided by the Consumer Protection (E-Commerce) Rules, 2020. Delays caused by events outside anyone's control are treated as the law provides.` },

  { slug: 'exchange', title: 'Replacement & Exchange Policy', body: `${HEAD}

## {{exchange_days}}-day replacement
You may ask for a replacement within {{exchange_days}} days of delivery if the item is damaged, faulty, wrong or not as described, or if you need a different size.

## Size exchange window
You may ask for a size exchange within {{exchange_days}} days of delivery.

## Condition
The item must be unworn, unwashed and unaltered, with original tags and packaging.

## How it works
- Email {{contact_email}} with your order number, current size and the size you need.
- An exchange depends on stock. If your size is not available, we will offer the choices allowed under our Returns and Refund policies.
- We send the replacement after the original passes inspection, unless we tell you otherwise.

## Shipping cost
{{return_shipping}}. If we sent the wrong or a faulty item, we bear the cost of the exchange.` },

  { slug: 'refund', title: 'Refund & Cancellation Policy', body: `${HEAD}

## Cancelling before dispatch
You may ask to cancel before your order is shipped by writing to {{contact_email}} or calling {{contact_phone}} with your order number. We do not charge a cancellation fee for a request made before dispatch.

## After dispatch
A shipped order cannot be cancelled. You may use the Returns or Exchange policy after delivery.

## Cancellation by us
We may cancel for lack of stock, an address we cannot serve, a clear pricing error, suspected fraud or failed verification. Any amount paid is refunded in full.

## Refunds
- Approved refunds are started within {{refund_days}} business days of approval (for returns, after the item passes inspection).
- Online payments are refunded to the original payment method through Razorpay. Your bank or provider may take extra days to show the amount.
- For cash on delivery, we will ask for bank or UPI details to send the refund. Never share an OTP, PIN or password.
- An advance paid online on a cash on delivery order is refunded if we cancel or if you cancel before dispatch.
- Whether shipping and cash on delivery charges are refunded depends on the reason. They are refunded in full when we cancel, or when the item is defective, damaged, wrong or not as described.

## Failed or duplicate payments
If money left your account but no order was confirmed, write to us with the payment reference. Such amounts are usually reversed automatically; otherwise we will refund them after checking.` },

  { slug: 'grievance', title: 'Grievance Redressal', body: `${HEAD}

## Grievance Officer
- Name: {{grievance_name}}
- Email: {{grievance_email}}
- Phone: {{grievance_phone}}
- Address: {{legal_name}}, {{address}}

## Customer care
{{contact_email}}, {{contact_phone}}

## How to complain
Use the Contact form and choose Complaint, or email the Grievance Officer. Include your name, email, phone, order number and what happened. Photos help.

## What happens next
- We acknowledge your complaint within 48 hours of receiving it.
- We give you a copy of the complaint as we recorded it.
- We aim to resolve it as early as possible and within one month of receiving it, as required by the Consumer Protection (E-Commerce) Rules, 2020. Where information technology rules require a shorter time for a particular kind of complaint, we follow the shorter time.

## Further help
You may also contact the National Consumer Helpline (1915 or consumerhelpline.gov.in) or approach the appropriate consumer commission. Using our process does not limit these rights.` },
];

export const POLICY_LINKS = DEFAULT_POLICIES.map(({ slug, title }) => ({ slug, title }));

export function fillPolicy(text, store) {
  return String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key) => (store?.[key] !== undefined && store[key] !== '' ? String(store[key]) : `[${key.toUpperCase().replace(/_/g, ' ')}]`));
}

/** Turns "## Heading", "- item" and blank-line paragraphs into blocks. No HTML is ever injected. */
export function toBlocks(text) {
  const blocks = [];
  for (const chunk of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    let para = []; let list = [];
    const flush = () => {
      if (para.length) blocks.push({ type: 'p', text: para.join(' ') });
      if (list.length) blocks.push({ type: 'ul', items: list });
      para = []; list = [];
    };
    for (const raw of chunk.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('## ')) { flush(); blocks.push({ type: 'h', text: line.slice(3) }); }
      else if (line.startsWith('- ')) { if (para.length) flush(); list.push(line.slice(2)); }
      else { if (list.length) flush(); para.push(line); }
    }
    flush();
  }
  return blocks;
}
