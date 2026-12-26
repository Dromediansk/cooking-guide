import ingredientsJson from "@content/ingredients.json";
import mealsJson from "@content/meals.json";
import type { Ingredient, Meal } from "./types";

export interface Content {
  meals: Meal[];
  mealById: ReadonlyMap<string, Meal>;
  ingredients: Ingredient[];
  ingredientById: ReadonlyMap<string, Ingredient>;
}

export function buildContent(meals: Meal[], ingredients: Ingredient[]): Content {
  return {
    meals,
    ingredients,
    mealById: new Map(meals.map((m) => [m.id, m])),
    ingredientById: new Map(ingredients.map((i) => [i.id, i])),
  };
}

// The file format is guarded by `content-schema.ts` in tests and in `npm run content:check`.
export const content = buildContent(mealsJson as Meal[], ingredientsJson as Ingredient[]);
