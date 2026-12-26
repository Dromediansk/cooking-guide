# Open questions

Where the app falls short of its intent, or where nobody has decided yet. This is not a backlog of features.

**For agents:** do not settle a question marked *Decision* yourself. Do not treat a *Bug* as intended behaviour.

When one is resolved, update the affected rule and delete the entry. Do not reuse its ID.

## Bugs

- **OQ-01** Eating at home on a recurring "eating out" slot does not last. After "Predsa jeme doma", the meal disappears again at the next regeneration or repair, even if it is locked. Undoing eating out for a second slot also cancels the first. Affects PL-07, PL-22.
- **OQ-02** After a failed repair, the message tells the user to press "Pregenerovať", but the button is called "Nový návrh". Affects HH-24.
- **OQ-03** Someone who accepts an invite but never fills in their details has full access, yet is not shown among members and cannot be removed. The warning before leaving also ignores such accounts, so it may wrongly say the household will be deleted. Affects HH-08, HH-13.
- **OQ-04** Promotions influence planning even when they are at a shop the household does not use. Affects PR-19.

## Decisions

- **OQ-05** *Shop priority.* A household using both shops always gets Lidl prices first and cannot choose Fresh first. Is that enough? Affects PR-03.
- **OQ-06** *Manual prices never expire*, and they also override a cheaper promotion. Should they age like downloaded ones? Affects PR-04, PR-17.
- **OQ-07** *Ratings after leaving.* Ratings from someone who left or was removed still influence the household. Should they be deleted? Affects PL-29.
- **OQ-08** *Regenerating after shopping.* A confirmed, already bought week can be regenerated without a warning. The list adds what is missing, but food already bought may go unused. Should we warn? Affects PL-25.
- **OQ-09** *Leftovers between weeks.* What remains of a pack is not carried over to the next week's list. Keep it simple, or account for it? Affects SH-02.
- **OQ-10** *Deleting an account.* A user can leave a household, but cannot delete their account and email in the app. What do we need before inviting more people? Affects HH-04.
- **OQ-11** *Measuring success.* Nothing measures whether planning really takes under 5 minutes for real users. Is asking the first users enough? Affects PG-01.

## Limits of the current content

- **OQ-12** Vegans have little choice: 3 breakfasts and 2 snacks (2026-12-26), so weeks repeat, and further allergies quickly leave empty slots. Do we add vegan meals, or is it outside our audience? Affects CT-05.
- **OQ-13** Every meal takes at most 15 active minutes, so the 20 and 30 minute limits currently change nothing. Affects HH-21.
- **OQ-14** Several meals differ from their source by more than 25 % in protein or calories. `npm run content:check` marks them with "!". They need a person to check whether the amounts are intentional. Affects CT-07.
