# Weekly planning

How a week is proposed, changed and used. Who eats and what they can eat comes from [households.md](households.md); the available meals from [content.md](content.md).

## The week

- **PL-01** A plan covers 7 days from its first day, not Monday to Sunday.
- **PL-02** The first plan starts today. The next one starts the day after the last one ends. Plans of one household never overlap.
- **PL-03** The app offers to propose the next week during the last three days of the latest plan.

## Hard rules

- **PL-04 (hard)** A meal suits the diet and allergies of **everyone** who eats it.
- **PL-05 (hard)** Active time does not exceed the household's limit. Passive time does not count.
- **PL-06 (hard)** If no meal qualifies, the slot stays empty and says why, naming the member whose diet or allergy is the reason. We never relax a rule to fill a slot.
- **PL-07 (hard)** Hard rules beat everything else, including locks and high ratings.

## What makes a good week

Among allowed meals, the generator looks for the best overall week. From strongest to weakest influence, roughly:

- **PL-08** Avoid disliked ingredients.
- **PL-09** Avoid meals rated 👎.
- **PL-10** Get each member close to their protein goal every day. Slightly under or over is fine; the penalty rises steeply below −10 % and above +23 %.
- **PL-11** Keep it varied: not the same meal twice in a day, few repeated cookings (breakfasts and snacks may repeat more), and different protein sources.
- **PL-12** Prefer what is cheap in effort and waste: less active time, fewer different ingredients, perishable packs used up.
- **PL-13** Slightly prefer meals rated 👍, meals with ingredients on promotion, and meals not used recently.

The exact weights are in `COST` in `src/domain/generator.ts`. Tune them there; update this list only when the order or intent changes.

- **PL-14** The same input and seed always give the same week, so any result can be reproduced and tested.

## Protein and portions

- **PL-15** One person is one portion. Portions are not scaled per person; the goal is reached by choosing meals.
- **PL-16** The daily goal is split between slots: breakfast 25 %, lunch 35 %, snack 10 %, dinner 30 %. A member is measured only against the slots we plan for them; someone who only has lunch with us has a target of 35 %.

## Batch cooking

- **PL-17** When a meal repeats within its shelf life, it is cooked once. The first entry shows how many portions to cook and for which days; later ones say it is already cooked.
- **PL-18 (hard)** One cooking never covers more days than the meal's shelf life.

## Changing a week

| Action | What changes | What stays |
|---|---|---|
| Swap | One meal, for the best alternative in the context of the week | Everything else |
| Regenerate | All unlocked meals from today on | Locked meals, one-off eating out, past days |
| Repair (automatic) | Only entries that no longer fit | Everything that still fits |

- **PL-19** Repair runs after a household change and covers today and future days in all current plans. A locked meal that breaks a hard rule is replaced and loses its lock.
- **PL-20** Repeated swapping shows every suitable meal once before starting over. If there is no alternative, the app says so.
- **PL-21** A meal must be unlocked before it can be swapped.
- **PL-22** "Eating out this time" applies to one entry and survives regeneration and repair. It can be undone.
- **PL-23** Past days cannot be changed.
- **PL-24** When two people change a plan at once, neither change is silently overwritten. The later one is applied to the updated plan.

## Confirming

- **PL-25** Confirming marks the week as accepted and opens its shopping list. It does not freeze the plan; meals can still be changed, and the list follows ([SH-06](shopping.md#from-plan-to-list)).

## Today

- **PL-26** Today shows the day's meals, who eats them, protein per person and at most three preparation steps. The next upcoming meal is open by default.
- **PL-27** A meal that violates a hard rule in a not-yet-repaired plan is shown with a clear warning to swap it.

## Ratings

- **PL-28** Each account can rate a meal 👍 or 👎. Tapping the same thumb again removes the rating.
- **PL-29** Ratings of the whole household are added up and count from the next proposal, regeneration or swap; rating a meal does not change the week by itself. A 👎 weighs far more than a 👍 and practically removes the meal while there are alternatives. One 👍 and one 👎 cancel out.

## Where it lives

| Rules | Code | Tests |
|---|---|---|
| PL-01 to PL-03 | `src/domain/schedule.ts`, `createPlan` in `src/server/planning.ts`, `src/app/(appka)/tyzden/page.tsx` | `tests/db/household.test.ts` (overlap) |
| PL-04 to PL-07 | `hardViolations` in `src/domain/meals.ts`, `candidatesFor` in `src/domain/generator.ts` | `src/domain/generator-rules.test.ts` |
| PL-08 to PL-14 | `COST`, `proteinCost`, `generateWeek` in `src/domain/generator.ts` | `src/domain/generator.test.ts` |
| PL-15, PL-16 | `src/domain/protein.ts` | `src/domain/generator.test.ts` |
| PL-17, PL-18 | `src/domain/cooking.ts`, `src/server/views.ts` | `src/domain/generator.test.ts` |
| PL-19 to PL-25 | `src/server/planning.ts`, `slotsForUpdate` in `src/domain/schedule.ts`, `src/app/actions/plan.ts` | `src/domain/generator.test.ts`, `tests/db/household.test.ts`, `e2e/hlavny-postup.spec.ts` |
| PL-26, PL-27 | `src/app/(appka)/dnes/page.tsx`, `src/server/views.ts` | `e2e/hlavny-postup.spec.ts` |
| PL-28, PL-29 | `rate` in `src/app/actions/plan.ts`, `src/components/meal-details.tsx` | `src/domain/generator.test.ts` |
