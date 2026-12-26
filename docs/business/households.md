# Households, members and schedule

Defines who we plan for and what each person can eat. Everything in [planning.md](planning.md) builds on this.

## Signing in

- **HH-01** Sign-in uses an email with a link and a 6-digit code. There are no passwords; a new account is created automatically.
- **HH-02** The link opens a page with a button rather than signing in directly, because mail filters open links in advance and would use them up.
- **HH-03** The link and the code expire after an hour and work once.

## Household and accounts

- **HH-04** An account belongs to at most one household. To move, leave the current one and accept an invite to the other.
- **HH-05 (hard)** Members see and change only their own household's data. Someone not signed in sees nothing.
- **HH-06** All accounts in a household have equal rights. There is no owner or administrator.
- **HH-07** Creating a household creates its first member, linked to the account, and proposes the first week.
- **HH-08** When the last account leaves, the household and all its plans are permanently deleted. The app warns about this first.

## Members

- **HH-09** A member has a name, a diet, allergies, disliked ingredients and an optional daily protein goal (20–400 g).
- **HH-10** A member does not need an account.
- **HH-11** An allergy is one of the 14 EU allergens or a specific ingredient, such as banana. Both are hard rules.
- **HH-12** A disliked ingredient is a strong preference, not a prohibition. It is used only when nothing else fits, and the meal then shows a note.
- **HH-13** Any account can remove another member, who also loses access. You cannot remove yourself; you leave instead.

## Invites

- **HH-14** An invite link is valid for 7 days and can be used by several people.
- **HH-15** Creating a new invite cancels the previous one.
- **HH-16** When accepting, the person picks which existing member without an account they are, or says they are not listed and fills in their own details.

## Schedule

- **HH-17** The schedule says, for each weekday and slot, who eats. It repeats every week.
- **HH-18** A new member's chosen slots apply to all seven days; single days are adjusted in the schedule.
- **HH-19** A slot can be marked as always eaten out. Nothing is planned or bought for it.
- **HH-20** A slot nobody eats is left out of the plan.

## Household settings

- **HH-21** The active preparation limit per meal is 15 minutes by default. The app offers 10, 15, 20 and 30.
- **HH-22** The household chooses where it shops: Lidl, Fresh or both. At least one is required.

## Effect on existing plans

- **HH-23** Changing members, the schedule or the time limit immediately triggers a repair ([PL-19](planning.md#changing-a-week)).
- **HH-24** If the repair fails, the change stays saved and the user is told that the plan may no longer fit.

## Where it lives

| Rules | Code | Tests |
|---|---|---|
| HH-01 to HH-03 | `src/app/actions/auth.ts`, `src/app/auth/potvrdit`, `supabase/templates/magic_link.html` | `e2e/hlavny-postup.spec.ts`, `e2e/spolocny-nakup.spec.ts` |
| HH-04 to HH-08, HH-13 to HH-16 | functions in `supabase/migrations/*_init.sql`, `src/app/actions/household.ts` | `tests/db/household.test.ts`, `tests/db/rls.test.ts` |
| HH-09 to HH-12 | `src/app/actions/household.ts`, `src/domain/meals.ts` | `src/domain/generator-rules.test.ts`, `src/domain/generator.test.ts` |
| HH-17 to HH-22 | `src/domain/schedule.ts`, `src/app/(appka)/domacnost` | `e2e/hlavny-postup.spec.ts` |
| HH-23, HH-24 | `repairAndGo` in `src/app/actions/household.ts`, `repairPlans` in `src/server/planning.ts` | `src/domain/generator.test.ts`, `e2e/hlavny-postup.spec.ts` |
