# Update only (5 Dec, after the deployed tees zip)
Copy these files over the deployed project, keeping the same folders. No database change and no new migration.

- app/(store)/collections/[line]/page.js (new: collection pages for cargos, t-shirts, hoodies)
- components/pages/HomePage.jsx (tile order cargos, t-shirts, hoodies; tiles open the collection pages; prices on tiles shown as "From ₹...")
- components/pages/ProductPage.jsx (shorter combo box, matching-piece card removed)
- components/store/CheckoutForm.jsx (WhatsApp checkbox removed, minus button on the order summary)
- components/store/store.css (styles for the above)
- lib/page-content.js (T-shirts tile photo default)
- TEES_UPDATE_NOTE.md
