export const SLOTS = ["ranajky", "obed", "snack", "vecera"] as const;
export type Slot = (typeof SLOTS)[number];

/** From the strictest to the loosest. An ingredient for a stricter diet also suits all looser ones. */
export const DIETS = ["vegan", "vegetarian", "pescetarian", "omnivore"] as const;
export type Diet = (typeof DIETS)[number];

/** The 14 allergens under EU Regulation 1169/2011. */
export const ALLERGENS = [
  "lepok", "kôrovce", "vajcia", "ryby", "arašidy", "sója", "mlieko", "orechy",
  "zeler", "horčica", "sezam", "siričitany", "vlčí bôb", "mäkkýše",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const DEPARTMENTS = [
  "zelenina", "pecivo", "chladene", "maso-ryby", "mrazene", "trvanlive", "konzervy", "spajza",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export type Unit = "g" | "ml" | "ks";

export interface Ingredient {
  id: string;
  name: string;
  department: Department;
  unit: Unit;
  pack: { size: number; label: string };
  /** Weight of one unit in grams (1 for g, density for ml, weight of a piece for ks). */
  gramsPerUnit: number;
  protein100g: number;
  kcal100g: number;
  allergens: Allergen[];
  /** The strictest diet the ingredient suits. */
  diet: Diet;
  /** The rest of the pack spoils quickly, so it is worth using up within the week. */
  perishable: boolean;
  /** Keeps for months and is usually already at home. */
  pantry: boolean;
  verified: boolean;
  source: { db: string; ref: string; name: string; url: string };
}

export interface Meal {
  id: string;
  name: string;
  slots: Slot[];
  activeMin: number;
  passiveMin: number;
  /** The number of days it can be eaten, including the cooking day. */
  keepsDays: number;
  /** Amounts for one portion, in the ingredient's unit. */
  ingredients: { id: string; amount: number }[];
  steps: string[];
  source: MealSource;
}

/** Where the amounts come from. Only a meal the product owner asked for may have no source. */
export type MealSource =
  | {
      kind: "recipe";
      site: string;
      title: string;
      /** null = the website does not name the author. */
      author: string | null;
      url: string;
      /** The values the source states for its own portion. */
      kcal: number;
      proteinG: number;
      /** How many portions of the source make one of ours. */
      portions: number;
      /** How our recipe differs from the source. */
      changes: string;
    }
  | { kind: "requested" };

/** An illustrative photo with a free licence. The file is `public/meals/<mealId>.webp`. */
export interface Photo {
  mealId: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  /** The page where the photo is published together with its licence. */
  url: string;
  /** The file from which `npm run content:photos` makes the cropped version. */
  file: string;
  /** Which part of the photo remains after cropping. */
  crop: "centre" | "top" | "bottom" | "left" | "right";
}

export interface Member {
  id: string;
  name: string;
  diet: Diet;
  /** An EU allergen or `surovina:<id>`. */
  allergies: string[];
  /** Ingredient ids. */
  disliked: string[];
  proteinGoalG: number | null;
}

/** One place in the plan: a day and a slot. */
export interface PlanEntry {
  /** YYYY-MM-DD */
  date: string;
  slot: Slot;
  mealId: string | null;
  eaterIds: string[];
  locked: boolean;
  /** Eating out: nothing is cooked or bought. */
  free: boolean;
  /** Filled in only when the slot is empty because nothing is suitable. */
  emptyReason: string | null;
}
