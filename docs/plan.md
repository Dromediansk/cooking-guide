# Plan and data model

Once a week the app proposes meals and shopping to a household. People confirm the proposal or tap to swap.

## Layers

| Layer | Where | Rule |
|---|---|---|
| Content | `content/*.json` | Ingredients, meals, price matching rules. No code. |
| Domain | `src/domain` | Pure functions: diets, protein, generator, shopping list, merging changes. No database, UI or clock. |
| Prices | `src/server/prices` | A separate module. The rest of the app only reads finished rows from the database and copes with their absence. |
| Server | `src/server`, server actions | Loads the user's data through RLS, calls the domain, saves the result. |
| UI | `src/app`, `src/components` | Today (Dnes), Week (Týždeň), Shopping (Nákup), Household (Domácnosť). |
| Offline | `public/sw.js`, `src/lib/shopping` | Shopping runs from IndexedDB; changes go into a queue and are synchronised. |

## Data model

```
households 1─* household_users (account, at most one household)
           1─* invites          (token hash only, valid for 7 days)
           1─* members          (diet, allergies, dislikes, protein goal; account is optional)
           1─* attendance       (member × weekday × slot = eats)
           1─* free_slots       (weekday × slot = free)
           1─* plans            (7 days from start_date, seed, version, confirmed)
                 1─* plan_entries   (date × slot: meal, who eats, lock, free, reason for an empty slot)
                 1─* shopping_items (STATE only: checked off/at home/custom item)
           1─* feedback         (account × meal = 👍/👎)
           1─* manual_prices    (price entered by the household)

price_offers, price_runs  (shared by everyone, written only by the server)
```

- **Amounts are not stored.** The list is always calculated from `plan_entries`, so it cannot drift from the plan.
  The database holds only state: how much of an item has been bought and whether it is at home.
- **Batch cooking is not stored.** It is derived from the plan: a later occurrence of a meal within its shelf life is a leftover from the same cooking.
- **A meal's protein, allergens and diet are not stored.** They are calculated from ingredients.

## Generator

`generateWeek(input, seed)`:
1. For each slot, rules out meals that break a diet, allergy or time limit. Nothing left → an empty slot with a reason.
2. Searches for the cheapest combination (seeded random changes, then local fine-tuning) by protein, shared ingredients, variety, feedback and promotions.
3. A swap is the same cost function with a single free slot.

## Offline shopping

Every tap = an operation with a timestamp, applied locally at once and stored in a queue in IndexedDB. The database function
`apply_shopping_ops` merges it field by field (the newer change wins), so neither order nor repetition matters.
The other device receives the change through Realtime.

## Order of work

1. This document. 2. Content, generator, list + tests. 3. Database, accounts, screens. 4. PWA and offline. 5. Prices.
