# Glossary

Use the English term in documents, the Slovak label in the interface and the code name in code.

## Core terms

| Term | In the app | In code | Meaning |
|---|---|---|---|
| Household | Domácnosť | `households` | People who share plans and one shopping list. |
| Member | Člen | `members`, `Member` | A person we plan meals for. May have no account, such as a child. |
| Account | Účet | `household_users` | A signed-in user. Belongs to at most one household. |
| Invite | Pozvánka | `invites` | A time-limited link for joining a household. |
| Slot | Raňajky, Obed, Snack, Večera | `Slot`: `ranajky`, `obed`, `snack`, `vecera` | One of the four meals of a day. |
| Schedule | Kto kedy je | `Schedule`: `attendance`, `free_slots` | Who eats which slot on which weekday. Repeats weekly. |
| Eating out | Jeme vonku | `free` | A slot with no cooking and no shopping. Recurring or one-off. |
| Plan | Týždeň | `plans`, `Plan` | Seven consecutive days of meals. |
| Entry | – | `plan_entries`, `PlanEntry` | One slot on one date in a plan. |
| Meal | Jedlo | `Meal` | A dish from our content, with ingredients and steps. |
| Ingredient | Surovina | `Ingredient` | Something you buy, with pack size and nutrition. |
| Pantry item | Skontroluj doma | `pantry`, department `spajza` | A long-lasting ingredient that is usually already at home. |

## Actions and states

| Term | In the app | In code | Meaning |
|---|---|---|---|
| Swap | Vymeniť | `swapMeal` | Replace one meal with the next best suitable one. |
| Lock | Zamknúť | `locked` | Keep a meal when the week is regenerated. |
| Regenerate | Nový návrh | `regeneratePlan` | Propose the unlocked rest of the week again. |
| Repair | – (automatic) | `repairPlans` | Replace only meals that no longer fit after a household change. |
| Confirm | Potvrdiť a nakúpiť | `confirmed_at` | Accept the week and go shopping. |
| Empty slot | shows the reason | `emptyReason` | No meal satisfies the hard rules. |
| Bought | V košíku | `bought` | How much of an item has been bought. |
| At home | Máme doma | `atHome` | The household already has it; do not buy. |
| Top-up | Dokúpiť | `topUp` | The plan grew after buying, so only the difference is needed. |
| Custom item | Vlastná položka | `vlastna:<uuid>` | An item added by hand, not from the plan. |

## Food and prices

| Term | In the app | In code | Meaning |
|---|---|---|---|
| Active time | min práce | `activeMin` | Minutes someone is actually working on the meal. |
| Passive time | min počká | `passiveMin` | Minutes it cooks by itself. |
| Shelf life | – | `keepsDays` | Days a cooked meal can be eaten, **including the cooking day**. 2 = today and tomorrow. |
| Batch cooking | Navar rovno … | `cookings` | One cooking that covers several entries. |
| Protein goal | Bielkoviny na deň | `proteinGoalG` | A member's daily target in grams. Optional. |
| Approximate | asi, orientačne | `approximate`, `verified: false` | Based on a value not confirmed in a nutrition database. |
| Offer | – | `price_offers`, `Offer` | A shop's product and price matched to an ingredient. |
| Promotion | akcia do … | `promoCents` | A temporary lower price with a validity period. |
| Loyalty price | S Lidl Plus | `loyaltyCents` | A price only for Lidl Plus members. |
| Manual price | zadané ručne | `manual_prices` | A price the household entered itself. |
| Missing price | cena chýba | `null` | We do not know the price. Never shown as 0 €. |

Diets, from strictest to loosest: vegan (Vegánska), vegetarian (Vegetariánska), pescetarian (Pescetariánska), omnivore (Všetko).
