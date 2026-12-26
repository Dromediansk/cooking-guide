import "server-only";
import { randomInt } from "node:crypto";
import { cache } from "react";
import { content } from "@/domain/content";
import { addDays, bratislavaDate } from "@/domain/dates";
import { generateWeek, swapMeal, type GeneratorInput } from "@/domain/generator";
import { PLAN_DAYS, slotsForUpdate, slotsForWeek } from "@/domain/schedule";
import type { PlanEntry, Slot } from "@/domain/types";
import { serverClient } from "@/lib/supabase/server";
import { fetchHousehold, must } from "./household";
import { promoIngredients } from "./promo";

export interface StoredEntry extends PlanEntry {
  /** Meals rejected while swapping. */
  seen: string[];
}
export interface Plan {
  id: string;
  startDate: string;
  endDate: string;
  seed: number;
  version: number;
  confirmed: boolean;
  entries: StoredEntry[];
}

export const today = () => bratislavaDate(new Date());

const PLAN_COLUMNS = "id, start_date, seed, version, confirmed_at, plan_entries(date, slot, meal_id, eater_ids, locked, free, empty_reason, seen)";

async function queryPlans(fromDate: string): Promise<Plan[]> {
  const supabase = await serverClient();
  const rows = must(await supabase.from("plans").select(PLAN_COLUMNS).gte("start_date", fromDate).order("start_date"));
  return rows.map((p) => ({
    id: p.id, startDate: p.start_date, endDate: addDays(p.start_date, PLAN_DAYS - 1), seed: p.seed, version: p.version,
    confirmed: p.confirmed_at !== null,
    entries: p.plan_entries.map((e) => ({
      date: e.date, slot: e.slot as Slot, mealId: e.meal_id, eaterIds: e.eater_ids, locked: e.locked, free: e.free,
      emptyReason: e.empty_reason, seen: e.seen,
    })),
  }));
}

/** Plans that have not ended yet: the current one and possibly the next. */
export const loadPlans = cache(() => queryPlans(addDays(today(), -(PLAN_DAYS - 1))));

async function fetchFeedback() {
  const supabase = await serverClient();
  const rows = must(await supabase.from("feedback").select("meal_id, value, user_id"));
  const totals: Record<string, number> = {};
  for (const r of rows) totals[r.meal_id] = (totals[r.meal_id] ?? 0) + r.value;
  return { rows, totals };
}
export const loadFeedback = cache(fetchFeedback);

async function freshHousehold() {
  const household = await fetchHousehold();
  if (!household) throw new Error("Nie si v žiadnej domácnosti.");
  return household;
}

async function generatorBase(startDate: string): Promise<Omit<GeneratorInput, "slots" | "recentMealIds">> {
  const [household, feedback, promo] = await Promise.all([
    freshHousehold(), fetchFeedback(), promoIngredients(startDate, addDays(startDate, PLAN_DAYS - 1)),
  ]);
  return { members: household.members, maxActiveMin: household.maxActiveMin, feedback: feedback.totals, promoIngredientIds: promo };
}

const mealIds = (entries: PlanEntry[]) => entries.flatMap((e) => e.mealId ?? []);
const newSeed = () => randomInt(1, 2 ** 31);

async function save(plan: Pick<Plan, "startDate" | "seed"> & Partial<Pick<Plan, "id" | "version">>, entries: (PlanEntry & { seen?: string[] })[]) {
  const supabase = await serverClient();
  return supabase.rpc("save_plan", {
    // The generated types do not know null for an optional uuid.
    p_plan: (plan.id ?? null) as string, p_start: plan.startDate, p_seed: plan.seed, p_version: plan.version ?? 0,
    p_entries: entries.map((e) => ({
      date: e.date, slot: e.slot, meal_id: e.mealId, eater_ids: e.eaterIds, locked: e.locked, free: e.free,
      empty_reason: e.emptyReason, seen: e.seen ?? [],
    })),
  });
}

/** Proposes a week that follows the last plan, otherwise starting today. */
export async function createPlan(): Promise<string> {
  const household = await freshHousehold();
  const plans = await queryPlans(addDays(today(), -2 * PLAN_DAYS));
  const last = plans.at(-1);
  const startDate = last && last.endDate >= today() ? addDays(last.endDate, 1) : today();
  const seed = newSeed();
  const entries = generateWeek({
    ...(await generatorBase(startDate)),
    slots: slotsForWeek(startDate, household.schedule),
    recentMealIds: last ? mealIds(last.entries) : [],
  }, seed, content);
  return must(await save({ startDate, seed }, entries));
}

type Change = (plan: Plan) => Promise<{ entries: (PlanEntry & { seen?: string[] })[]; seed?: number } | null>;

/** Loads the latest plan, changes it and saves it. If someone else changed it meanwhile, retries on the new state. */
async function changePlan(planId: string, change: Change): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const plan = (await queryPlans(addDays(today(), -(PLAN_DAYS - 1)))).find((p) => p.id === planId);
    if (!plan) throw new Error("Tento týždeň už neexistuje.");
    const next = await change(plan);
    if (!next) return false;
    const { error } = await save({ ...plan, seed: next.seed ?? plan.seed }, next.entries);
    if (!error) return true;
    if (error.message !== "plan_changed") throw new Error(error.message);
  }
  throw new Error("Plán práve mení niekto iný. Skús to znova.");
}

const withSeen = (entries: PlanEntry[], old: StoredEntry[]) =>
  entries.map((e) => ({ ...e, seen: old.find((o) => o.date === e.date && o.slot === e.slot)?.seen ?? [] }));

export function regeneratePlan(planId: string) {
  return changePlan(planId, async (plan) => {
    const household = await freshHousehold();
    const seed = newSeed();
    const slots = slotsForUpdate(plan.startDate, household.schedule, plan.entries, today(), "regenerate");
    const entries = generateWeek({ ...(await generatorBase(plan.startDate)), slots, recentMealIds: mealIds(plan.entries.filter((e) => !e.locked)) }, seed, content);
    return { entries, seed };
  });
}

/** After a change to members, schedule or time limit: replaces only what is no longer suitable. */
export async function repairPlans() {
  const household = await freshHousehold();
  for (const { id } of await queryPlans(addDays(today(), -(PLAN_DAYS - 1)))) {
    await changePlan(id, async (plan) => {
      const slots = slotsForUpdate(plan.startDate, household.schedule, plan.entries, today(), "repair");
      const entries = generateWeek({ ...(await generatorBase(plan.startDate)), slots, recentMealIds: [] }, plan.seed, content);
      return { entries: withSeen(entries, plan.entries) };
    });
  }
}

type Place = { date: string; slot: Slot };
const at = (place: Place) => (e: Place) => e.date === place.date && e.slot === place.slot;

function editable(plan: Plan, place: Place): StoredEntry {
  const entry = plan.entries.find(at(place));
  if (!entry) throw new Error("Toto jedlo už v pláne nie je.");
  if (entry.date < today()) throw new Error("Minulé dni sa už nemenia.");
  return entry;
}

/** Returns false when no other suitable meal exists. */
export function swapEntry(planId: string, place: Place) {
  return changePlan(planId, async (plan) => {
    const entry = editable(plan, place);
    const base = await generatorBase(plan.startDate);
    const result = swapMeal(plan.entries, place, entry.seen, { ...base, recentMealIds: [] }, plan.seed, content);
    if (!result) return null;
    return {
      entries: plan.entries.map((e) =>
        e === entry ? { ...e, mealId: result.mealId, seen: result.seen, free: false, locked: false, emptyReason: null } : e),
    };
  });
}

export function setLocked(planId: string, place: Place, locked: boolean) {
  return changePlan(planId, async (plan) => {
    const entry = editable(plan, place);
    if (!entry.mealId) return null;
    return { entries: plan.entries.map((e) => (e === entry ? { ...e, locked } : e)) };
  });
}

/** A one-off "eating out" and undoing it. */
export function setFree(planId: string, place: Place, free: boolean) {
  return changePlan(planId, async (plan) => {
    const entry = editable(plan, place);
    if (free) {
      return { entries: plan.entries.map((e) => (e === entry ? { ...e, mealId: null, free: true, locked: true, emptyReason: null } : e)) };
    }
    const household = await freshHousehold();
    const request = slotsForWeek(plan.startDate, household.schedule).find(at(place))!;
    const slots = slotsForUpdate(plan.startDate, household.schedule, plan.entries, today(), "repair")
      .map((s) => (at(place)(s) ? { ...request, free: false } : s));
    const entries = generateWeek({ ...(await generatorBase(plan.startDate)), slots, recentMealIds: [] }, plan.seed, content);
    return { entries: withSeen(entries, plan.entries) };
  });
}
