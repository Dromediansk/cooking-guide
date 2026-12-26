import type { Content } from "./content";
import { DIETS, type Allergen, type Diet, type Meal, type Member } from "./types";

export const INGREDIENT_ALLERGY_PREFIX = "surovina:";

export interface MealFacts {
  proteinG: number;
  kcal: number;
  allergens: Allergen[];
  diet: Diet;
  /** Aspoň jedna hodnota nie je overená v databáze. */
  approximate: boolean;
  /** Surovina, z ktorej je najviac bielkovín. */
  mainProteinId: string;
}

/** Všetko sa počíta zo surovín, v súbore jedál sa tieto údaje neuvádzajú. */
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
    if (!ingredient) throw new Error(`Jedlo ${meal.id} používa neznámu surovinu ${id}`);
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

/** Tvrdé pravidlá. Prázdny výsledok = jedlo je pre týchto ľudí v poriadku. */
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

/** Kto z jediacich nemá rád ktorú surovinu. */
export function dislikesIn(meal: Meal, eaters: Member[]): { member: Member; ingredientId: string }[] {
  return eaters.flatMap((member) =>
    meal.ingredients.filter((i) => member.disliked.includes(i.id)).map((i) => ({ member, ingredientId: i.id })));
}
