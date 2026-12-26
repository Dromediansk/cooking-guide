# Meals and ingredients

The dishes the app can propose. Content lives in data files and can be edited without changing code; the [main README](../../README.md) has the step-by-step guide.

## Meals

- **CT-01** Meals are simple, use commonly available ingredients and have at most three preparation steps.
- **CT-02** Each meal states its slots, active and passive time, shelf life, and ingredient amounts for one portion.
- **CT-03 (hard)** Protein, calories, allergens and diet are always calculated from ingredients, never typed in by hand.
- **CT-04 (hard)** Cooked rice is eaten within 2 days, including the cooking day.
- **CT-05** Minimum offer: 30 meals, with at least 6 breakfasts, 12 lunches, 8 dinners and 4 snacks. At least 20 must be suitable for pescetarians.
- **CT-06** The ID of a published meal never changes, because saved plans refer to it. If a meal is removed, old plans ask the user to swap it.

## Recipe sources

- **CT-07** Recipes are taken from fitness websites, not invented. Each links to its source, names the author if known, and says what we changed.
- **CT-08** Preparation steps are written in our own words. We do not copy text or photos from the source.
- **CT-09** A source means "published on a fitness website", not "approved by a nutrition professional". Do not claim otherwise in the app.
- **CT-10** A meal without a source is allowed only if the product owner asked for it. The app says its amounts are an estimate.

## Ingredients

- **CT-11** Each ingredient has a department, unit, pack size, nutrition per 100 g, allergens and the strictest diet it suits.
- **CT-12** Nutrition comes from USDA FoodData Central, with a link. Where it has no matching product, values from product labels are used and marked as unverified; meals whose protein depends on them show it as approximate.
- **CT-13 (hard)** Allergens are recorded cautiously: if an ingredient commonly contains one, it is listed.
- **CT-14** We do not track traces ("may contain"). The app tells people to check the label.
- **CT-15** Every ingredient is used by at least one meal.

## Calories

- **CT-16** Calories are one approximate figure per portion in the meal detail. They are not added up and have no goal ([NG-08](product.md#what-we-do-not-build)).

## Where it lives

| Rules | Code | Tests |
|---|---|---|
| CT-01, CT-02, CT-07, CT-11 | `content/*.json`, `src/domain/content-schema.ts` | `src/domain/content.test.ts` |
| CT-03 | `mealFacts` in `src/domain/meals.ts` | `src/domain/content.test.ts` |
| CT-04, CT-05, CT-10, CT-15 | `content/*.json` | `src/domain/content.test.ts` |
| CT-08, CT-09, CT-13 | – (editorial, checked by a person) | – |
| CT-06, CT-12, CT-14, CT-16 | `src/server/views.ts`, `src/components/meal-details.tsx`, `src/components/member-fields.tsx` | – |

Run `npm run content:check` after every change. It validates the files, lists the current meals with their protein and diet, and flags meals that differ from their source by more than 25 %.
