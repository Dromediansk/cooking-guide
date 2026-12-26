import { dateRange, isoWeekday } from "./dates";
import type { SlotRequest } from "./generator";
import { SLOTS, type PlanEntry, type Slot } from "./types";

export const PLAN_DAYS = 7;

/** The recurring "who eats when" setting. */
export interface Schedule {
  attendance: { memberId: string; weekday: number; slot: Slot }[];
  freeSlots: { weekday: number; slot: Slot }[];
}

export function slotsForWeek(startDate: string, schedule: Schedule): SlotRequest[] {
  return dateRange(startDate, PLAN_DAYS).flatMap((date) => {
    const weekday = isoWeekday(date);
    return SLOTS.map((slot) => ({
      date,
      slot,
      eaterIds: schedule.attendance.filter((a) => a.weekday === weekday && a.slot === slot).map((a) => a.memberId).sort(),
      free: schedule.freeSlots.some((f) => f.weekday === weekday && f.slot === slot),
    }));
  });
}

/**
 * Input for recalculating an existing plan.
 * `regenerate` replaces everything unlocked, `repair` keeps everything that is still suitable.
 */
export function slotsForUpdate(
  startDate: string, schedule: Schedule, existing: PlanEntry[], today: string, how: "regenerate" | "repair",
): SlotRequest[] {
  const find = (date: string, slot: Slot) => existing.find((e) => e.date === date && e.slot === slot);
  const past = existing.filter((e) => e.date < today).map((e): SlotRequest => ({
    date: e.date, slot: e.slot, eaterIds: e.eaterIds, free: e.free, current: { mealId: e.mealId, mode: "frozen" },
  }));
  const upcoming = slotsForWeek(startDate, schedule).filter((s) => s.date >= today).map((request): SlotRequest => {
    const now = find(request.date, request.slot);
    if (!now) return request;
    // "Eating out" set for this week only is a locked free slot.
    if (now.free && now.locked) return { ...request, free: true };
    if (now.locked) return { ...request, current: { mealId: now.mealId, mode: "locked" } };
    return how === "repair" ? { ...request, current: { mealId: now.mealId, mode: "keep" } } : request;
  });
  return [...past, ...upcoming];
}
