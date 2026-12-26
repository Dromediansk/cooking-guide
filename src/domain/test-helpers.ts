import { expect } from "vitest";
import { content } from "./content";
import type { GeneratorInput } from "./generator";
import { INGREDIENT_ALLERGY_PREFIX } from "./meals";
import { SAMPLE_MEMBERS, SAMPLE_SCHEDULE } from "./sample";
import { slotsForWeek } from "./schedule";
import { DIETS, type Member, type PlanEntry } from "./types";

/** Monday. */
export const START = "2026-12-28";
export const sampleInput = (over: Partial<GeneratorInput> = {}): GeneratorInput => ({
  slots: slotsForWeek(START, SAMPLE_SCHEDULE), members: SAMPLE_MEMBERS, maxActiveMin: 15,
  feedback: {}, promoIngredientIds: [], recentMealIds: [], ...over,
});

/**
 * An independent check of the hard rules, directly on the ingredients.
 * Deliberately does not use `hardViolations`, otherwise the code would be verifying itself.
 */
export function expectSafe(entries: PlanEntry[], members: Member[], maxActiveMin: number) {
  for (const entry of entries) {
    if (!entry.mealId) continue;
    const meal = content.mealById.get(entry.mealId)!;
    expect(meal.slots).toContain(entry.slot);
    expect(meal.activeMin).toBeLessThanOrEqual(maxActiveMin);
    expect(entry.eaterIds.length).toBeGreaterThan(0);
    for (const id of entry.eaterIds) {
      const member = members.find((m) => m.id === id)!;
      const allowed = { vegan: ["vegan"], vegetarian: ["vegan", "vegetarian"], pescetarian: ["vegan", "vegetarian", "pescetarian"], omnivore: [...DIETS] }[member.diet];
      for (const { id: ingredientId } of meal.ingredients) {
        const ingredient = content.ingredientById.get(ingredientId)!;
        expect(allowed).toContain(ingredient.diet);
        for (const allergen of ingredient.allergens) expect(member.allergies).not.toContain(allergen);
        expect(member.allergies).not.toContain(INGREDIENT_ALLERGY_PREFIX + ingredientId);
      }
    }
  }
}
