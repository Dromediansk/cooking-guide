import { z } from "zod";
import { ALLERGENS, DEPARTMENTS, DIETS, SLOTS } from "./types";

const id = z.string().regex(/^[a-z0-9-]+$/, "An id may contain only lowercase letters, digits and hyphens");

const ingredientSchema = z.strictObject({
  id,
  name: z.string().min(1),
  department: z.enum(DEPARTMENTS),
  unit: z.enum(["g", "ml", "ks"]),
  pack: z.strictObject({ size: z.number().positive(), label: z.string().min(1) }),
  gramsPerUnit: z.number().positive(),
  protein100g: z.number().min(0).max(100),
  kcal100g: z.number().min(0).max(900),
  allergens: z.array(z.enum(ALLERGENS)),
  diet: z.enum(DIETS),
  perishable: z.boolean(),
  pantry: z.boolean(),
  verified: z.boolean(),
  source: z.strictObject({ db: z.string().min(1), ref: z.string(), name: z.string().min(1), url: z.string() }),
});

const mealSchema = z.strictObject({
  id,
  name: z.string().min(1),
  slots: z.array(z.enum(SLOTS)).min(1),
  activeMin: z.number().int().min(0),
  passiveMin: z.number().int().min(0),
  keepsDays: z.number().int().min(1).max(5),
  ingredients: z.array(z.strictObject({ id, amount: z.number().positive() })).min(1),
  steps: z.array(z.string().min(1)).min(1).max(3),
  source: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("recipe"),
      site: z.string().min(1),
      title: z.string().min(1),
      author: z.string().min(1).nullable(),
      url: z.url({ protocol: /^https$/, error: "The recipe link must be a valid https address" }),
      kcal: z.number().positive(),
      proteinG: z.number().positive(),
      portions: z.number().positive().max(3),
      changes: z.string(),
    }),
    z.strictObject({ kind: z.literal("requested") }),
  ]),
});

const https = z.url({ protocol: /^https$/, error: "Must be a valid https address" });
const photoSchema = z.strictObject({
  mealId: id,
  title: z.string().min(1),
  author: z.string().min(1),
  license: z.string().regex(/^(CC0|CC BY(-SA)? \d\.\d.*|Public domain)$/, "Only these licences are allowed: CC0, CC BY, CC BY-SA and public domain"),
  licenseUrl: https,
  url: https,
  file: https,
  crop: z.enum(["centre", "top", "bottom", "left", "right"]),
});

/** A photo must belong to an existing meal and have a licence that allows publication. */
export function validatePhotos(rawPhotos: unknown[], mealIds: ReadonlySet<string>): string[] {
  const seen = new Set<string>();
  return rawPhotos.flatMap((raw, index) => {
    const result = photoSchema.safeParse(raw);
    const name = `photos.json / ${(raw as { mealId?: string } | null)?.mealId ?? `item ${index + 1}`}`;
    if (!result.success) return result.error.issues.map((issue) => `${name}: ${issue.path.join(".")} – ${issue.message}`);
    const { mealId } = result.data;
    const errors = [...(mealIds.has(mealId) ? [] : [`${name}: no such meal`]), ...(seen.has(mealId) ? [`${name}: the meal has two photos`] : [])];
    seen.add(mealId);
    return errors;
  });
}

/** Returns a list of errors understandable even to someone who only edits the content. */
export function validateContent(rawMeals: unknown, rawIngredients: unknown): string[] {
  const errors: string[] = [];
  const parse = <T>(file: string, schema: z.ZodType<T>, raw: unknown): T[] => {
    if (!Array.isArray(raw)) {
      errors.push(`${file}: a list is expected`);
      return [];
    }
    return raw.flatMap((item, index) => {
      const result = schema.safeParse(item);
      if (result.success) return [result.data];
      const name = (item as { id?: string } | null)?.id ?? `item ${index + 1}`;
      for (const issue of result.error.issues) errors.push(`${file} / ${name}: ${issue.path.join(".")} – ${issue.message}`);
      return [];
    });
  };
  const ingredients = parse("ingredients.json", ingredientSchema, rawIngredients);
  const meals = parse("meals.json", mealSchema, rawMeals);

  for (const [file, items] of [["ingredients.json", ingredients], ["meals.json", meals]] as const) {
    const seen = new Set<string>();
    for (const item of items) {
      if (seen.has(item.id)) errors.push(`${file} / ${item.id}: duplicate id`);
      seen.add(item.id);
    }
  }
  for (const i of ingredients) {
    if (i.verified && !i.source.url) errors.push(`ingredients.json / ${i.id}: a verified value must link to its source`);
  }
  const known = new Set(ingredients.map((i) => i.id));
  for (const meal of meals) {
    const used = new Set<string>();
    for (const { id: ingredientId } of meal.ingredients) {
      if (!known.has(ingredientId)) errors.push(`meals.json / ${meal.id}: unknown ingredient ${ingredientId}`);
      if (used.has(ingredientId)) errors.push(`meals.json / ${meal.id}: ingredient ${ingredientId} is listed twice`);
      used.add(ingredientId);
    }
  }
  return errors;
}
