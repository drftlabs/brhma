# Shadowfax step 1: serviceability
Apply on top of `brhma-update-risk-checkout-6dec.zip`. No SQL.

## Add these in Vercel > Settings > Environment Variables, then redeploy
- `SHADOWFAX_API_TOKEN` = your token (never put it in code or chat again; it was shared in a message, so consider rotating it in the SFX 360 portal)
- `SHADOWFAX_ENV` = `staging` (default) or `production`. Staging and production tokens are different: a 401 means the token is for the other one.
- `SHADOWFAX_SERVICE` = which leg to check. Default `customer_delivery` (the customer's PIN). The docs list `marketplace`/`regular` in the quickstart and `customer_delivery`, `warehouse_pickup`, `seller_pickup` etc. in the guide: confirm the right one with your Shadowfax account manager.
- `SHADOWFAX_TIER` (optional) = `Marketplace` (Regular clients) or `Surface_Mkt` (Surface clients). Empty: any listed tier counts.
- `SHADOWFAX_ENFORCE` = `1` to stop orders to PINs Shadowfax cannot serve (PIN box and order). Default off: only recorded, nothing blocked.

## What it does
- `lib/shadowfax.js`: `GET /v1/clients/serviceability/?service=...&pincodes=...` with `Authorization: Token ...`, 4 s timeout, 6 h cache per PIN, fails open (a Shadowfax outage never blocks a customer).
- Staff check: while signed in to admin, open `/api/admin/shadowfax?pins=560034,110005`. It shows Shadowfax's answer and the setup in use (never the token).
- The PIN lookup (`/api/address/pin`), the risk quote and order creation now use it to decide **cash on delivery by PIN** whenever `SHADOWFAX_API_TOKEN` is set (answers are cached in the database for 24 hours; see `RISK_UPDATE_NOTE.md`). A PIN it does not list gets no COD. It blocks whole orders only when `SHADOWFAX_ENFORCE=1`.

## Not tested
This workspace cannot reach Shadowfax, so no live call was made. Only the code and the parsing (from the documented `[{code, services}]` answer) are tested. Do the first check with the staff URL above before turning ENFORCE on.
Next steps from the docs: place order (POST /v3/clients/orders/), tracking, webhooks.
