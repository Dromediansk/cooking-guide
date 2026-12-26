import type { Content } from "./content";
import { mealFacts } from "./meals";
import type { PlanEntry, Slot } from "./types";

/** What share of the daily goal each slot should cover. */
export const SLOT_SHARE: Record<Slot, number> = { ranajky: 0.25, obed: 0.35, snack: 0.1, vecera: 0.3 };

export interface MemberDayProtein {
  bySlot: { slot: Slot; proteinG: number }[];
  totalG: number;
  /** The goal reduced to the slots the app plans for this member on that day. */
  targetG: number | null;
}

export function memberDayProtein(
  entries: PlanEntry[], date: string, member: { id: string; proteinGoalG: number | null }, content: Content,
): MemberDayProtein {
  const mine = entries.filter((e) => e.date === date && !e.free && e.eaterIds.includes(member.id));
  const bySlot = mine.map((e) => {
    const meal = e.mealId ? content.mealById.get(e.mealId) : undefined;
    return { slot: e.slot, proteinG: meal ? mealFacts(meal, content).proteinG : 0 };
  });
  const share = mine.reduce((sum, e) => sum + SLOT_SHARE[e.slot], 0);
  return {
    bySlot,
    totalG: bySlot.reduce((sum, s) => sum + s.proteinG, 0),
    targetG: member.proteinGoalG === null || share === 0 ? null : member.proteinGoalG * share,
  };
}
