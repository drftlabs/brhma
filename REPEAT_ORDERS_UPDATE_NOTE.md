# Update 6 Dec: repeat orders, customer profile, GPS map link, COD amount in code popup
1. Run supabase/migrations/014_repeat_orders.sql in the Supabase SQL editor (safe to run twice; it also marks existing orders).
2. Deploy these files.
- Repeat order = same email OR same phone, with an earlier confirmed order. Shown as a red badge in the orders list, a filter "Repeat orders only", and a call-centre alert on the order.
- Customer profile: admin > Customers > click the name (or the link on an order). Shows all orders, addresses, totals.
- Order page: "Delivery location" always shown with an Open in Google Maps link (latitude, longitude).
- WhatsApp code popup shows the total payable on COD.
