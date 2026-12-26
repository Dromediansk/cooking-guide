export const SLOTS = ["ranajky", "obed", "snack", "vecera"] as const;
export type Slot = (typeof SLOTS)[number];

/** Od najprísnejšej po najvoľnejšiu. Surovina pre prísnejšiu diétu vyhovuje aj všetkým voľnejším. */
export const DIETS = ["vegan", "vegetarian", "pescetarian", "omnivore"] as const;
export type Diet = (typeof DIETS)[number];

/** 14 alergénov podľa nariadenia EÚ 1169/2011. */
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
  /** Hmotnosť jednej jednotky v gramoch (1 pre g, hustota pre ml, hmotnosť kusa pre ks). */
  gramsPerUnit: number;
  protein100g: number;
  kcal100g: number;
  allergens: Allergen[];
  /** Najprísnejšia diéta, ktorej surovina vyhovuje. */
  diet: Diet;
  /** Zvyšok balenia sa rýchlo kazí, preto sa oplatí ho v týždni dojesť. */
  perishable: boolean;
  /** Vydrží mesiace a väčšinou ju už doma máš. */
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
  /** Počet dní vrátane dňa varenia, počas ktorých sa dá jesť. */
  keepsDays: number;
  /** Množstvá na jednu porciu v jednotke suroviny. */
  ingredients: { id: string; amount: number }[];
  steps: string[];
  source: MealSource;
}

/** Odkiaľ sú množstvá. Bez zdroja smie byť len jedlo, ktoré si vyžiadalo zadanie. */
export type MealSource =
  | {
      kind: "recept";
      site: string;
      title: string;
      /** null = web autora neuvádza. */
      author: string | null;
      url: string;
      /** Hodnoty, ktoré zdroj uvádza na svoju porciu. */
      kcal: number;
      proteinG: number;
      /** Koľko porcií zo zdroja je jedna naša porcia. */
      portions: number;
      /** V čom sa náš recept od zdroja líši. */
      changes: string;
    }
  | { kind: "zadanie" };

/** Ilustračná fotka s voľnou licenciou. Súbor je `public/jedla/<mealId>.webp`. */
export interface Photo {
  mealId: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  /** Stránka, kde je fotka zverejnená aj s licenciou. */
  url: string;
  /** Súbor, z ktorého `npm run content:photos` vyrobí orezanú verziu. */
  file: string;
  /** Ktorá časť fotky ostane po orezaní. */
  crop: "centre" | "top" | "bottom" | "left" | "right";
}

export interface Member {
  id: string;
  name: string;
  diet: Diet;
  /** Alergén EÚ alebo `surovina:<id>`. */
  allergies: string[];
  /** Id surovín. */
  disliked: string[];
  proteinGoalG: number | null;
}

/** Jedno miesto v pláne: deň a chod. */
export interface PlanEntry {
  /** YYYY-MM-DD */
  date: string;
  slot: Slot;
  mealId: string | null;
  eaterIds: string[];
  locked: boolean;
  /** Jeme vonku, nič sa nevarí ani nenakupuje. */
  free: boolean;
  /** Vyplnené, len keď je miesto prázdne, lebo nič nevyhovuje. */
  emptyReason: string | null;
}
