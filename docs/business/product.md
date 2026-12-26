# Product

## In one sentence

Once a week, Jedálniček proposes what a household will eat and what it needs to buy; people just confirm it or swap a meal.

## Who it is for

People who do not enjoy cooking or planning the shopping, but want to eat healthily and with plenty of protein. They live in Slovakia and shop mostly at Lidl, sometimes at Fresh.

The first users are one family and a few friends. It is for private use, not a public service.

## The problem

Deciding what to eat, checking that it suits everyone, and turning it into a shopping list is a weekly chore. Households with different diets, allergies, schedules and protein goals have to work it out by hand.

## Principles

When a decision is unclear, start here.

- **PP-01 (hard)** Safety before convenience. An empty slot is better than a meal that breaks someone's diet or allergy.
- **PP-02** Fewer decisions for the user. Between two solutions, pick the one that asks less of them.
- **PP-03 (hard)** Be honest about what we do not know. Estimated nutrition, missing prices and unsourced recipes are labelled as such.
- **PP-04** The list must work in the shop: readable, one-handed, and without a signal.
- **PP-05 (hard)** A household's data is visible only to that household.
- **PP-06** Extras must not break the core. Planning and shopping work fully without prices.

## The weekly journey

1. **Sign in** with an email link or code. No password.
2. **Set up**: name, diet, protein goal, allergies, which meals to plan. The first week is generated straight away.
3. **Review the week** (Týždeň): swap what does not appeal, lock what must stay, mark meals eaten out.
4. **Confirm**, which opens the shopping list (Nákup).
5. **Mark what is already at home**, then check items off in the shop. Others see it live.
6. **Each day**, open Today (Dnes) for the meals, up to three steps each, and protein per person. Rate meals.
7. **Near the end of the week**, propose the next one.

People, schedule and settings are managed under Household (Domácnosť).

## What success looks like

- **PG-01** A new user gets from sign-in to a shopping list within 5 minutes; planning a later week takes no longer.
- **PG-02** The household shops from a single list.
- **PG-03** No plan ever breaks a diet or an allergy.
- **PG-04** In the sample household, the member with a 130 g protein goal gets 117–160 g on every day without a free meal.
- **PG-05** Nothing checked off offline is lost.

## What we do not build

- **NG-01** Ordering groceries.
- **NG-02** Barcode scanning or receipt reading.
- **NG-03** AI features.
- **NG-04** Payments.
- **NG-05** Native mobile apps. It is a web app that can be added to the home screen.
- **NG-06** Public sharing.
- **NG-07** Comparing which shop is cheapest.
- **NG-08** A recipe database or a calorie counter.

These are decisions, not a backlog. Changing one is up to the product owner.

## Constraints on every feature

- **PC-01** The interface is in Slovak, designed first for a phone held in one hand.
- **PC-02** Controls are accessible, and both light and dark mode are supported.
- **PC-03** Every screen has a sensible empty state and error state that tells the user what to do next.
- **PC-04** "Today" and all date rules follow the Europe/Bratislava time zone.
