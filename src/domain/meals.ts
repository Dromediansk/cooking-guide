import type { Content } from "./content";
import { DIETS, type Allergen, type Diet, type Meal, type Member } from "./types";

export const INGREDIENT_ALLERGY_PREFIX = "surovina:";

export interface MealFacts {
  proteinG: number;
  kcal: number;
  allergens: Allergen[];
  diet: Diet;
  /** At least one value is not verified in a database. */
  approximate: boolean;
  /** The ingredient that provides the most protein. */
  mainProteinId: string;
}

/** Everything is calculated from ingredients; the meals file does not state these values. */
export function mealFacts(meal: Meal, content: Content): MealFacts {
  let proteinG = 0;
  let kcal = 0;
  let dietRank = 0;
  let approximate = false;
  let mainProteinId = "";
  let mainProtein = -1;
  const allergens = new Set<Allergen>();
  for (const { id, amount } of meal.ingredients) {
    const ingredient = content.ingredientById.get(id);
    if (!ingredient) throw new Error(`Meal ${meal.id} uses an unknown ingredient ${id}`);
    const protein = (amount * ingredient.gramsPerUnit * ingredient.protein100g) / 100;
    proteinG += protein;
    kcal += (amount * ingredient.gramsPerUnit * ingredient.kcal100g) / 100;
    if (protein > mainProtein) [mainProtein, mainProteinId] = [protein, id];
    dietRank = Math.max(dietRank, DIETS.indexOf(ingredient.diet));
    if (!ingredient.verified && protein > 0) approximate = true;
    for (const allergen of ingredient.allergens) allergens.add(allergen);
  }
  return { proteinG, kcal, allergens: [...allergens], diet: DIETS[dietRank]!, approximate, mainProteinId };
}

export type Violation =
  | { kind: "diet"; member: Member }
  | { kind: "allergy"; member: Member; what: string }
  | { kind: "time" };

/** Hard rules. An empty result = the meal is fine for these people. */
export function hardViolations(meal: Meal, facts: MealFacts, eaters: Member[], maxActiveMin: number, content: Content): Violation[] {
  const violations: Violation[] = [];
  for (const member of eaters) {
    if (DIETS.indexOf(facts.diet) > DIETS.indexOf(member.diet)) violations.push({ kind: "diet", member });
    for (const allergy of member.allergies) {
      if (allergy.startsWith(INGREDIENT_ALLERGY_PREFIX)) {
        const id = allergy.slice(INGREDIENT_ALLERGY_PREFIX.length);
        if (meal.ingredients.some((i) => i.id === id)) {
          violations.push({ kind: "allergy", member, what: content.ingredientById.get(id)?.name.toLowerCase() ?? id });
        }
      } else if ((facts.allergens as string[]).includes(allergy)) {
        violations.push({ kind: "allergy", member, what: allergy });
      }
    }
  }
  if (meal.activeMin > maxActiveMin) violations.push({ kind: "time" });
  return violations;
}

/** Which eater dislikes which ingredient. */
export function dislikesIn(meal: Meal, eaters: Member[]): { member: Member; ingredientId: string }[] {
  return eaters.flatMap((member) =>
    meal.ingredients.filter((i) => member.disliked.includes(i.id)).map((i) => ({ member, ingredientId: i.id })));
}
