# Decisions

Where something was unclear, the solution that leaves the user with fewer decisions won.

## Planning
- **A week is 7 days from the day it is created**, not Monday to Sunday. A new user always gets a full week and "Dnes" (Today) works at once. The next plan starts the day after the previous one ends.
- **1 person = 1 portion.** Portions are not scaled per person; we reach the protein goal by choosing meals.
- **The protein goal is reduced to what the app plans** (breakfast 25 %, lunch 35 %, dinner 30 %, snack 10 %). Someone who only eats lunch has a goal of 35 % of the day.
- **A disliked ingredient** is not a hard rule (the brief does not list it as one), but its penalty is so high that it is used only if nothing else is suitable. The meal detail shows a warning.
- **An allergy** is one of the 14 EU allergens or a specific ingredient (e.g. banana). Both are hard rules.
- **Shelf life `keepsDays`** = the number of days including the cooking day. 2 = today and tomorrow.
- **A change to members, schedule or time limit** immediately rechecks today and the future days of plans. What is suitable stays; what no longer is (even if locked) is replaced. Past days do not change.
- **"Jeme vonku" (eating out)** can be set permanently in the schedule or once, on a meal in the week.
- **Salt, black pepper and water** are not listed among ingredients. Oil, soy sauce and the like are, under "Skontroluj doma" (check at home).

## Shopping
- **Changing the plan after shopping:** when an item is checked off, we remember the amount bought. If the plan later needs more, the item comes back with only the missing amount.
- **Conflicts:** for each field (bought, at home, deleted) the later change wins. A time in the future is cut back to the server's time.
- **Custom items** belong to the given week.

## Accounts
- **An account is in one household.** No switcher is needed. Changing = leaving and accepting an invite.
- **An invite** is valid for 7 days and can be used by several people. A new invite cancels the old one. The database holds only a hash.
- **The email contains both a link and a 6-digit code.** On iPhone the link opens in Safari, not in the installed app; the code solves this.
- **The link leads to a page with a button.** Corporate mail filters open links in advance and would use up the one-time token.

## Content
- **Protein source: USDA FoodData Central** (SR Legacy and Foundation), with the record ID for every ingredient. Where USDA has no matching product (skyr, tofu, protein pudding…), the value comes from the labels of similar products and has `verified: false`. The app marks these as approximate.
- **Allergens are conservative** (smoked tofu also lists gluten because of soy sauce, frozen prawns list sulphites). We do not track traces ("may contain"); the app tells people to check the label.

- **Recipes are not invented, they are taken over.** Amounts come from recipes on the Vilgain and GymBeam websites, converted per person. Every meal has a link, an author (if the website names one) and a note on how it differs. The steps are written in our own words; we copy neither texts nor photos.
- **What the source does not guarantee:** the websites do not say that the authors are trainers or nutritionists. GymBeam describes its main author as a cookbook author and blogger. A source therefore means "published on a fitness website", not "approved by a trainer".
- **Six meals from the brief have no matching recipe** (`"kind": "requested"`): skyr with oats, tofu with edamame and rice, tortillas with prawns, tortillas with sardines, smoked tofu with hummus, and protein pudding. The app says that their amounts are an estimate.
- **A portion** is 0.5 to 2 portions of the source, so that the day meets the protein goal. The multiplier is in `source.portions`.
- **Calories** are just one approximate number in the meal detail, calculated from ingredients. They are not added up and have no goal; the app is not a calorie counter.
- **Cooked rice keeps for at most 2 days** including the cooking day, and the steps remind people to cool it quickly. A test guards this.
- **Photos are illustrative, with a free licence** (Wikimedia Commons, Openverse). They show a similar meal, not exactly our recipe, and the app says so next to them, along with the author and licence. Photos from recipe websites are protected by copyright and the repository is public, so we do not use them. The list of authors and licences is in `content/photos.json`.
- **We host the photos ourselves**, cropped to 960 × 600. The app does not depend on someone else's server, and nobody else sees visits to the meal plan.

## Prices
- **We do not compare shops.** The price shown is from the household's first shop that has one (Lidl by default, then Fresh). A manual price takes precedence.
- **A promotion without a stated validity** on lidl.sk applies only on the day of the download.
- **robots.txt:** the rules are respected. `api.cenyslovensko.sk` resets the connection on `/robots.txt`, so its rules cannot be read; since the brief specified this source, we continue and record it in the result of the run. For lidl.sk, an unreadable robots.txt means no download.
- **Data is replaced shop by shop.** When a chain reports nothing on a given day (on 2026-12-26 the whole of Lidl was missing from the state source), its last prices stay with their original date. A regular price older than 30 days is no longer used.
- **A source that is off** (`PRICE_SOURCES`) also loses its stored prices on the next run. Manual prices stay.
- **Once a day, even after an error.** A failed run is not repeated automatically that day.
- **The "cena chýba" (price missing) line** is shown only when at least one price is known. With prices off it would appear on every item.

## Technology
- **Live changes have a safety net:** an open Shopping screen also refreshes every 20 seconds, because a live connection can fail silently.
- **TypeScript 6**, not 7: Next.js and eslint-config-next do not support 7 yet.
- **Supabase CLI 2.114.0** run through `npx`, on ports 5452x so that it does not clash with other local projects.
