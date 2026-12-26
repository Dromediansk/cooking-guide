# Shopping list

Turns a plan into one shared list that works in the shop. Prices shown on it are described in [prices.md](prices.md).

## From plan to list

- **SH-01 (hard)** Quantities always match the plan: portion × number of people eating, summed over the week.
- **SH-02** Each plan has its own list. With two current weeks, the user can switch; the latest confirmed week opens by default.
- **SH-03** Quantities are rounded up to whole packs. The exact amount needed is available as well.
- **SH-04** Items are grouped by shop department. Custom items follow, then pantry items under "Skontroluj doma".
- **SH-05** Salt, black pepper and water are assumed to be at home and never listed. Oil, soy sauce and similar are listed as pantry items.
- **SH-06** When the plan changes, the list changes with it. If more is needed than was already bought, only the difference comes back, marked "Dokúpiť".

## Using the list

- **SH-07** An item is to buy, bought (V košíku) or at home (Máme doma).
- **SH-08** Tapping has two modes: "Čo máme doma" marks items as at home before shopping, "V obchode" checks them off as bought.
- **SH-09** Checking off records whole packs, because that is what people carry home.
- **SH-10** Anyone can add a custom item. It belongs to that week's list and can be deleted. Items from the plan cannot be deleted, only marked as at home.
- **SH-11** The item detail shows which meals and days it is for.

## Sharing

- **SH-12** Changes appear on other devices live. If the live connection fails, an open list still refreshes every 20 seconds.
- **SH-13** Bought, at home and deleted are merged separately; for each, the later change wins. One person's tap does not undo a different kind of change by someone else.

## Without a signal

- **SH-14 (hard)** The list opens and works offline, provided it was opened once online on that device. It is the only screen that does.
- **SH-15 (hard)** Offline changes are kept on the device, even after closing the app, and sent once the connection returns.
- **SH-16** The app shows that it is offline and how many changes are waiting.
- **SH-17** If the server cannot accept a change, for example because the week no longer exists, the user is told.
- **SH-18** Waiting changes are never sent under a different account.
- **SH-19** Signing out clears the household's data from the device. If changes are still waiting, the app warns first.

## Where it lives

| Rules | Code | Tests |
|---|---|---|
| SH-01 to SH-11 | `src/domain/shopping.ts`, `src/app/(appka)/nakup` | `src/domain/shopping.test.ts`, `e2e/hlavny-postup.spec.ts` |
| SH-12, SH-13 | `src/lib/shopping/store.ts`, `applyOp` in `src/domain/shopping.ts`, `apply_shopping_ops` in `supabase/migrations/*_init.sql` | `src/lib/shopping/store.test.ts`, `tests/db/household.test.ts`, `e2e/spolocny-nakup.spec.ts` |
| SH-14 to SH-18 | `public/sw.js`, `src/lib/shopping` | `src/lib/shopping/store.test.ts`, `e2e/spolocny-nakup.spec.ts` |
| SH-19 | `src/app/(appka)/domacnost/account-buttons.tsx` | – |

The merge rule SH-13 exists twice, in `applyOp` and in `apply_shopping_ops`. Always change both.
