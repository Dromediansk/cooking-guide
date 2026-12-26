# Business documentation

What Jedálniček does, for whom, and by which rules. Written for people deciding what to build and for agents building it.

The interface and the meal content are in Slovak; code, comments, tests and documents are in English. [glossary.md](glossary.md) maps between them.

## Where to find what

| Question | Document |
|---|---|
| Why does this exist, who is it for, what do we refuse to build? | [product.md](product.md) |
| What does this word mean, and what is it called in the app and code? | [glossary.md](glossary.md) |
| Accounts, members, invites, who eats when | [households.md](households.md) |
| How a week is proposed, changed and confirmed; today's meals; ratings | [planning.md](planning.md) |
| Shopping list, checking off, working offline | [shopping.md](shopping.md) |
| Where prices come from and how they are shown | [prices.md](prices.md) |
| Meals, ingredients, nutrition and recipe sources | [content.md](content.md) |
| Known bugs, limits and undecided questions | [open-questions.md](open-questions.md) |

Outside this folder:

- [../plan.md](../plan.md): architecture and data model.
- [../decisions.md](../decisions.md): why a particular solution was chosen.
- [../../README.md](../../README.md): running, deploying, adding a meal or a price source.

## How to read a rule

Every rule has an ID, for example **PL-07**. Use it in tasks, commits and tests ("change PL-07 so that…").

- Rules describe **what the app does today**. Anything broken, missing or undecided belongs in [open-questions.md](open-questions.md).
- A rule marked **(hard)** must never be broken, whatever the convenience. All others may be traded off, but only on purpose.
- Each document ends with a table showing where its rules live in the code and which tests guard them.

## How to edit

1. Change the rule in the one place it is written. Elsewhere, link to its ID instead of repeating it.
2. Give a new rule the next free number in its document. Never renumber or reuse an ID. For a dropped rule, keep the line: `**PL-07** Removed 2027-01-15: reason.`
3. Write one rule per bullet, in plain words, without implementation details.
4. Put the reasoning behind a non-obvious choice in [../decisions.md](../decisions.md).
5. When you resolve an open question, update the affected rule and delete the question.

## When you change the app

1. Read [product.md](product.md) and the document for the area you are touching.
2. If the request contradicts a hard rule or a non-goal, raise it before building.
3. Change the rule, the code and the test together, in the same commit.
4. If the code and a rule disagree, do not assume either is right. Check [open-questions.md](open-questions.md), then ask the product owner.

Last checked in full against the code: 2026-12-26, commit `afb61f1`.
