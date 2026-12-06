# Oversized Tees (Drop 01, second tee batch) - update note, 7 Dec 2026

Five new products, one per element, so every element now has two tees, one pocket hoodie and one pair of cargo joggers.

| Product | Slug | SKU | Price |
|---|---|---|---|
| Terrain Oversized Tee | terrain-street-tee | BR-D01-ST-TER | Rs 2,100 |
| Orbit Oversized Tee | orbit-street-tee | BR-D01-ST-ORB | Rs 2,100 |
| Slipstream Oversized Tee | slipstream-street-tee | BR-D01-ST-SLP | Rs 2,100 |
| Ember Oversized Tee | ember-street-tee | BR-D01-ST-EMB | Rs 2,100 |
| Tide Oversized Tee | tide-street-tee | BR-D01-ST-TID | Rs 2,100 |

## To deploy
1. Run `supabase/migrations/016_oversized_tees.sql` in the Supabase SQL editor (safe to run twice; never overwrites edits).
2. Upload the changed files and deploy.
3. Admin > Inventory: set real stock for every size. It starts at 0, so every size shows sold out until you do.

## What changed
- Product pages use your text word for word. The hero walks the front photo: whole tee, chest print, pocket, sleeve. The three detail cards are the three cards from your text.
- Combo: every oversized tee page shows "tee + cargo joggers, 20% off the pair". Each cargo page now shows three combos: heavyweight tee, oversized tee, hoodie.
- T-shirts collection shows ten tees (heavyweight first, then oversized). The menu and footer name them "Heavyweight" and "Oversized". The home page five-element scroll still shows the five heavyweight tees; the tee row lists all ten.
- Batch tag: `content.batch = 'oversized'`. Combo checks use `content.pair`, so no server change was needed.

## Please confirm
- Price Rs 2,100 (change in Admin > Products if you want a different price for this batch).
- Fabric (French terry, about 260 GSM) and DTF print on terry are planned, not confirmed; ask the maker for a wash and crack test. The site says "Planned" and "to be confirmed" for fabric and care.
- Hindi lines and the vertical Hindi words need a native check.
- Size chart: the size guide gives fit advice only, as for the earlier tees.
