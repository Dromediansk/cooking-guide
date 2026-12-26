import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { content } from "./content";
import { addDays } from "./dates";
import { candidatesFor, generateWeek, swapMeal, type GeneratorInput } from "./generator";
import { INGREDIENT_ALLERGY_PREFIX } from "./meals";
import { expectSafe, sampleInput, START } from "./test-helpers";
import { ALLERGENS, DIETS, SLOTS, type Member } from "./types";

const memberArb = (id: string): fc.Arbitrary<Member> => fc.record({
  id: fc.constant(id), name: fc.constant(`Member ${id}`), diet: fc.constantFrom(...DIETS),
  allergies: fc.uniqueArray(fc.oneof(
    { weight: 3, arbitrary: fc.constantFrom<string>(...ALLERGENS) },
    { weight: 1, arbitrary: fc.constantFrom(...content.ingredients.map((i) => INGREDIENT_ALLERGY_PREFIX + i.id)) },
  ), { maxLength: 4 }),
  disliked: fc.uniqueArray(fc.constantFrom(...content.ingredients.map((i) => i.id)), { maxLength: 4 }),
  proteinGoalG: fc.option(fc.integer({ min: 40, max: 220 })),
});
const householdArb = fc.integer({ min: 1, max: 5 }).chain((n) => fc.record({
  members: fc.tuple(...Array.from({ length: n }, (_, i) => memberArb(`m${i}`))) as fc.Arbitrary<Member[]>,
  maxActiveMin: fc.constantFrom(5, 10, 15, 30),
  seed: fc.integer({ min: 0, max: 2 ** 31 - 1 }),
  present: fc.array(fc.boolean(), { minLength: n * 28, maxLength: n * 28 }),
  free: fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 28, maxLength: 28 }),
  currentMeals: fc.array(fc.option(fc.tuple(fc.constantFrom(...content.meals.map((m) => m.id)), fc.constantFrom("locked" as const, "keep" as const))), { minLength: 28, maxLength: 28 }),
}));
const toInput = (h: { members: Member[]; maxActiveMin: number; present: boolean[]; free: number[]; currentMeals: ([string, "locked" | "keep"] | null)[] }): GeneratorInput => ({
  slots: Array.from({ length: 28 }, (_, i) => ({
    date: addDays(START, Math.floor(i / 4)), slot: SLOTS[i % 4]!, free: h.free[i] === 0,
    eaterIds: h.members.filter((_, m) => h.present[m * 28 + i]).map((m) => m.id),
    ...(h.currentMeals[i] ? { current: { mealId: h.currentMeals[i]![0], mode: h.currentMeals[i]![1] } } : {}),
  })),
  members: h.members, maxActiveMin: h.maxActiveMin, feedback: {}, promoIngredientIds: [], recentMealIds: [],
});

describe("hard rules", () => {
  it("never breaks a diet, allergy or time limit for random households, even with locked meals", () => {
    let filled = 0;
    let empty = 0;
    fc.assert(fc.property(householdArb, (h) => {
      const input = toInput(h);
      const entries = generateWeek(input, h.seed, content);
      expectSafe(entries, h.members, h.maxActiveMin);
      for (const slot of input.slots) {
        const entry = entries.find((e) => e.date === slot.date && e.slot === slot.slot);
        if (slot.free) expect(entry).toMatchObject({ free: true, mealId: null });
        else if (slot.eaterIds.length === 0) expect(entry).toBeUndefined();
        else if (entry!.mealId) filled++;
        else { empty++; expect(entry!.emptyReason).toMatch(/nevyhovuje žiadne/); }
      }
    }), { numRuns: 150, seed: 20261226 });
    // A safeguard that the test really exercised both branches.
    expect(filled).toBeGreaterThan(1000);
    expect(empty).toBeGreaterThan(20);
  }, 60_000);

  it("candidate selection is safe across thousands of households", () => {
    fc.assert(fc.property(fc.array(memberArb("x"), { minLength: 1, maxLength: 4 }), fc.constantFrom(...SLOTS), fc.constantFrom(0, 5, 10, 15), (people, slot, limit) => {
      const members = people.map((m, i) => ({ ...m, id: `m${i}` }));
      const { meals, reason } = candidatesFor(slot, members, limit, content);
      expectSafe(meals.map((m) => ({ date: START, slot, mealId: m.id, eaterIds: members.map((x) => x.id), locked: false, free: false, emptyReason: null })), members, limit);
      expect(reason === null).toBe(meals.length > 0);
    }), { numRuns: 3000, seed: 7 });
  }, 60_000);

  it("a swap never offers an unsuitable meal", () => {
    fc.assert(fc.property(householdArb, fc.nat(), (h, n) => {
      const input = toInput(h);
      const entries = generateWeek(input, h.seed, content);
      const targets = entries.filter((e) => !e.free);
      if (targets.length === 0) return;
      const target = targets[n % targets.length]!;
      const swapped = swapMeal(entries, target, [], input, h.seed, content);
      if (swapped) expectSafe([{ ...target, mealId: swapped.mealId }], h.members, h.maxActiveMin);
    }), { numRuns: 60, seed: 99 });
  }, 60_000);

  it("explains an empty slot with a name and a reason", () => {
    const member: Member = { id: "z", name: "Zuzka", diet: "vegan", allergies: ["sója", "arašidy", "lepok"], disliked: [], proteinGoalG: null };
    const entries = generateWeek(sampleInput({ members: [member], slots: [{ date: START, slot: "ranajky", eaterIds: ["z"], free: false }] }), 1, content);
    expect(entries[0]!.mealId).toBeNull();
    expect(entries[0]!.emptyReason).toContain("Zuzka");
    expect(entries[0]!.emptyReason).toContain("Z 14 raňajok nevyhovuje žiadne");
  });
});
