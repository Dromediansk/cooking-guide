"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { content } from "@/domain/content";
import { isIsoDate } from "@/domain/dates";
import { SLOTS } from "@/domain/types";
import { serverClient } from "@/lib/supabase/server";
import { currentUserId, requireHousehold } from "@/server/household";
import * as planning from "@/server/planning";
import type { ActionState } from "./result";

const placeSchema = z.object({ planId: z.uuid(), date: z.string().refine(isIsoDate), slot: z.enum(SLOTS) });
export type Place = z.input<typeof placeSchema>;

async function run(work: () => Promise<unknown>, nothing?: string): Promise<ActionState> {
  try {
    const result = await work();
    revalidatePath("/", "layout");
    return result === false && nothing ? { error: nothing } : null;
  } catch (error) {
    console.error(error);
    // Messages from planning.ts are written for the user; technical errors are not.
    const own = error instanceof Error && /[.!]$/.test(error.message) && /^[A-ZÁČĎÉÍĽŇÓŠŤÚÝŽ]/.test(error.message);
    return { error: own ? error.message : "Nepodarilo sa to. Skontroluj pripojenie a skús to znova." };
  }
}

export async function newPlan(): Promise<ActionState> {
  let id = "";
  const failed = await run(async () => { id = await planning.createPlan(); });
  return failed ?? redirect(`/week?plan=${id}`);
}

export const regenerate = async (planId: string) => run(() => planning.regeneratePlan(z.uuid().parse(planId)));

export async function swap(input: Place) {
  const { planId, ...place } = placeSchema.parse(input);
  return run(() => planning.swapEntry(planId, place), "Iné vyhovujúce jedlo na toto miesto nemáme.");
}

export async function lock(input: Place, locked: boolean) {
  const { planId, ...place } = placeSchema.parse(input);
  return run(() => planning.setLocked(planId, place, locked === true));
}

export async function eatOut(input: Place, free: boolean) {
  const { planId, ...place } = placeSchema.parse(input);
  return run(() => planning.setFree(planId, place, free === true));
}

export async function confirmPlan(planId: string): Promise<ActionState> {
  const id = z.uuid().parse(planId);
  const failed = await run(async () => {
    const supabase = await serverClient();
    const { error } = await supabase.from("plans").update({ confirmed_at: new Date().toISOString() }).eq("id", id);
    if (error) throw new Error(error.message);
  });
  return failed ?? redirect(`/shopping?plan=${id}`);
}

/** Tapping the same thumb again cancels the rating (value = 0). */
export async function rate(mealId: string, value: -1 | 0 | 1): Promise<ActionState> {
  if (!content.mealById.has(mealId) || ![-1, 0, 1].includes(value)) return { error: "Neznáme jedlo." };
  return run(async () => {
    const [household, userId, supabase] = [await requireHousehold(), await currentUserId(), await serverClient()];
    const key = { household_id: household.id, user_id: userId, meal_id: mealId };
    const { error } = value === 0
      ? await supabase.from("feedback").delete().match(key)
      : await supabase.from("feedback").upsert({ ...key, value });
    if (error) throw new Error(error.message);
  });
}
