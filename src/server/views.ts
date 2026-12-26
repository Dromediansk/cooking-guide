import "server-only";
import { content } from "@/domain/content";
import { cookingOf, cookings } from "@/domain/cooking";
import { formatWeekday } from "@/domain/dates";
import { formatAmount } from "@/domain/labels";
import { dislikesIn, hardViolations, mealFacts } from "@/domain/meals";
import { photoByMeal } from "@/domain/photos";
import type { MealSource, Photo, Slot } from "@/domain/types";
import type { Household } from "./household";
import type { Plan, StoredEntry } from "./planning";

export interface MealView {
  id: string;
  name: string;
  proteinG: number;
  /** Rounded to tens; it is only a rough guide. */
  kcal: number;
  source: MealSource;
  photo: Pick<Photo, "author" | "license" | "licenseUrl" | "url"> | null;
  approximate: boolean;
  activeMin: number;
  passiveMin: number;
  steps: string[];
  portions: number;
  ingredients: { name: string; amount: string }[];
  /** The meal is already cooked from another day. */
  leftoverFrom: string | null;
  /** The days for which this cooking makes extra. */
  alsoFor: string[];
  /** A broken hard rule (for example a new allergy, the plan not yet recalculated). */
  danger: string[];
  dislikes: string[];
  vote: -1 | 0 | 1;
}
export interface EntryView {
  planId: string;
  date: string;
  slot: Slot;
  editable: boolean;
  locked: boolean;
  free: boolean;
  emptyReason: string | null;
  eaters: string[];
  meal: MealView | null;
}

export function entryView(entry: StoredEntry, plan: Plan, household: Household, votes: Record<string, number>, today: string): EntryView {
  const eaters = household.members.filter((m) => entry.eaterIds.includes(m.id));
  const base = {
    planId: plan.id, date: entry.date, slot: entry.slot, editable: entry.date >= today, locked: entry.locked, free: entry.free,
    emptyReason: entry.emptyReason, eaters: eaters.map((m) => m.name),
  };
  const meal = entry.mealId ? content.mealById.get(entry.mealId) : undefined;
  if (!meal) {
    const gone = entry.mealId ? "Toto jedlo už v ponuke nie je. Vymeň ho." : entry.emptyReason;
    return { ...base, emptyReason: gone, meal: null };
  }
  const facts = mealFacts(meal, content);
  const photo = photoByMeal.get(meal.id);
  const cooking = cookingOf(cookings(plan.entries, content), entry.date, entry.slot);
  const first = cooking?.entries[0];
  const cooksNow = !first || (first.date === entry.date && first.slot === entry.slot);
  const portions = cooksNow ? (cooking?.entries.reduce((n, e) => n + e.eaterIds.length, 0) ?? entry.eaterIds.length) : entry.eaterIds.length;
  return {
    ...base,
    meal: {
      id: meal.id, name: meal.name, proteinG: Math.round(facts.proteinG), kcal: Math.round(facts.kcal / 10) * 10, source: meal.source,
      photo: photo ? { author: photo.author, license: photo.license, licenseUrl: photo.licenseUrl, url: photo.url } : null, approximate: facts.approximate,
      activeMin: meal.activeMin, passiveMin: meal.passiveMin, steps: meal.steps, portions,
      ingredients: meal.ingredients.map((i) => {
        const ingredient = content.ingredientById.get(i.id)!;
        return { name: ingredient.name, amount: formatAmount(i.amount * portions, ingredient.unit) };
      }),
      leftoverFrom: cooksNow ? null : first.date === entry.date ? "dnes" : formatWeekday(first.date),
      alsoFor: cooksNow ? [...new Set(cooking?.entries.map((e) => e.date).filter((d) => d !== entry.date))].map(formatWeekday) : [],
      danger: entry.date < today ? [] : hardViolations(meal, facts, eaters, household.maxActiveMin, content).map((v) =>
        v.kind === "allergy" ? `Obsahuje ${v.what}, ${v.member.name} má alergiu.` : v.kind === "diet" ? `Nevyhovuje diéte (${v.member.name}).` : "Trvá dlhšie, než je váš limit."),
      dislikes: dislikesIn(meal, eaters).map((d) => `${d.member.name} nemá v obľube: ${content.ingredientById.get(d.ingredientId)!.name.toLowerCase()}.`),
      vote: (votes[meal.id] ?? 0) as -1 | 0 | 1,
    },
  };
}
