import type { Content } from "./content";
import { daysBetween } from "./dates";
import { SLOTS, type PlanEntry } from "./types";

export interface Cooking {
  mealId: string;
  cookDate: string;
  entries: PlanEntry[];
}

export const byDateAndSlot = (a: Pick<PlanEntry, "date" | "slot">, b: Pick<PlanEntry, "date" | "slot">) =>
  a.date < b.date ? -1 : a.date > b.date ? 1 : SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot);

/**
 * Derives cookings from the plan. A later occurrence of a meal belongs to the same cooking
 * until more days have passed since it than the meal keeps.
 */
export function cookings(entries: PlanEntry[], content: Content): Cooking[] {
  const result: Cooking[] = [];
  const latest = new Map<string, Cooking>();
  for (const entry of [...entries].sort(byDateAndSlot)) {
    if (!entry.mealId || entry.eaterIds.length === 0) continue;
    const meal = content.mealById.get(entry.mealId);
    if (!meal) continue;
    const open = latest.get(meal.id);
    if (open && daysBetween(open.cookDate, entry.date) < meal.keepsDays) {
      open.entries.push(entry);
    } else {
      const cooking = { mealId: meal.id, cookDate: entry.date, entries: [entry] };
      latest.set(meal.id, cooking);
      result.push(cooking);
    }
  }
  return result;
}

export const cookingOf = (all: Cooking[], date: string, slot: string) =>
  all.find((c) => c.entries.some((e) => e.date === date && e.slot === slot));
