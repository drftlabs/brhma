# Address flow and header update (5 Dec evening)
Copy these files over the deployed project, same folders. No database change.

## Checkout address
- First you see two buttons: a dark brown "Use current location" (with a GPS target icon) and "Or add address". The privacy line is gone.
- Use current location: after the location is found, only House / flat no., Landmark and "Area in this PIN code" (a list of the areas of that PIN, with "Other" at the end) open. The PIN code shows below, locked. City and state are filled from the location and not shown. "Add address instead" switches to typing.
- Add address: House / flat no., Landmark, then Area. Suggestions from Google appear as you type (from 2 letters, short pause). Picking one fills the PIN code (editable) and city and state (hidden). If the PIN has several areas, "Choose your area" appears with "Other" at the end; Other opens a box to type your area. Changing the PIN refills city and state. If the PIN is not found, the PIN field shows an error.
- Without a Google key the form goes straight to the typing flow (no buttons, no suggestions).

## Order page
- The order status page and the order link page show "View location pin" (Google Maps) when the order has a pinned location (from the location button or a picked suggestion). City and state still show in the address.

## Headers
- Home page: the back button is removed (menu stays).
- Collection pages (hoodies, t-shirts, cargos): back button and menu button added, with the same menu.

## Tested
102 unit tests, build, phone-size browser checks of both address flows, area list with Other, locked PIN, and the headers. Google answers in the test were stand-ins.
## Not tested
Real Google suggestions and location on a real phone, a full order with the new address fields, and the location link on a real order (needs Supabase).
