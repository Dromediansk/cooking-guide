"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { content } from "@/domain/content";
import { INGREDIENT_ALLERGY_PREFIX } from "@/domain/meals";
import { ALLERGENS, DIETS, SLOTS, type Slot } from "@/domain/types";
import { serverClient } from "@/lib/supabase/server";
import { currentUserId, must, requireHousehold } from "@/server/household";
import { createPlan, repairPlans } from "@/server/planning";
import { errorText, type ActionState } from "./result";

const ingredientId = z.string().refine((id) => content.ingredientById.has(id));
const allergy = z.union([
  z.enum(ALLERGENS),
  z.string().startsWith(INGREDIENT_ALLERGY_PREFIX).refine((v) => content.ingredientById.has(v.slice(INGREDIENT_ALLERGY_PREFIX.length))),
]);
const memberSchema = z.object({
  name: z.string().trim().min(1, "Zadaj meno.").max(40, "Meno je príliš dlhé."),
  diet: z.enum(DIETS, "Vyber diétu."),
  allergies: z.array(allergy),
  disliked: z.array(ingredientId),
  protein_goal_g: z.union([z.literal("").transform(() => null), z.coerce.number().int().min(20).max(400)], "Cieľ bielkovín má byť 20 až 400 g."),
});

function readMember(form: FormData) {
  return memberSchema.safeParse({
    name: form.get("name"), diet: form.get("diet"), allergies: form.getAll("allergies"), disliked: form.getAll("disliked"),
    protein_goal_g: String(form.get("protein") ?? "").trim(),
  });
}
const firstIssue = (error: z.ZodError): ActionState => ({ error: error.issues[0]?.message ?? "Skontroluj vyplnené údaje." });

/** Default "who eats when" for a new member; it can be fine-tuned in the schedule. */
function readSlots(form: FormData): Slot[] {
  return SLOTS.filter((s) => form.getAll("slots").includes(s));
}

export async function createHousehold(_: ActionState, form: FormData): Promise<ActionState> {
  const member = readMember(form);
  if (!member.success) return firstIssue(member.error);
  const slots = readSlots(form);
  if (slots.length === 0) return { error: "Vyber aspoň jedno jedlo, ktoré máme plánovať." };
  try {
    const supabase = await serverClient();
    must(await supabase.rpc("create_household", { p_name: String(form.get("household") ?? "").trim() || "Domácnosť", p_member: member.data, p_slots: slots }));
    await createPlan();
  } catch (error) {
    return { error: errorText(error) };
  }
  redirect("/week");
}

export async function saveMember(_: ActionState, form: FormData): Promise<ActionState> {
  const member = readMember(form);
  if (!member.success) return firstIssue(member.error);
  const id = String(form.get("id") ?? "");
  try {
    const household = await requireHousehold();
    const supabase = await serverClient();
    if (id) {
      const rows = must(await supabase.from("members").update(member.data).eq("id", id).select("id"));
      if (rows.length === 0) return { error: "Tento člen už neexistuje." };
    } else {
      const me = await currentUserId();
      const linkMe = form.get("me") === "1" && !household.members.some((m) => m.userId === me);
      must(await supabase.rpc("add_member", { p_member: member.data, p_slots: readSlots(form), p_link_me: linkMe }));
    }
  } catch (error) {
    return { error: errorText(error) };
  }
  return repairAndGo("/household");
}

/** The data is already saved. If the plan repair fails we must say so, because the plan may no longer be suitable. */
async function repairAndGo(path: string): Promise<ActionState> {
  revalidatePath("/", "layout");
  try {
    await repairPlans();
  } catch (error) {
    console.error(error);
    return { error: "Uložené, ale plán sa nepodarilo prepočítať. Otvor Týždeň a daj Pregenerovať." };
  }
  redirect(path);
}

export async function removeMember(id: string): Promise<ActionState> {
  try {
    const supabase = await serverClient();
    const { error } = await supabase.rpc("remove_member", { p_member: id });
    if (error) throw error;
  } catch (error) {
    return { error: errorText(error) };
  }
  return repairAndGo("/household");
}

const scheduleSchema = z.object({
  attendance: z.array(z.object({ member_id: z.uuid(), weekday: z.number().int().min(1).max(7), slot: z.enum(SLOTS) })).max(1000),
  free: z.array(z.object({ weekday: z.number().int().min(1).max(7), slot: z.enum(SLOTS) })).max(28),
});

export async function saveSchedule(input: z.input<typeof scheduleSchema>): Promise<ActionState> {
  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) return { error: "Rozvrh sa nepodarilo prečítať." };
  try {
    const supabase = await serverClient();
    const { error } = await supabase.rpc("save_schedule", { p_attendance: parsed.data.attendance, p_free: parsed.data.free });
    if (error) throw error;
  } catch (error) {
    return { error: errorText(error) };
  }
  return repairAndGo("/household");
}

export async function saveHousehold(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = z.object({
    name: z.string().trim().min(1, "Zadaj názov domácnosti.").max(60, "Názov je príliš dlhý."),
    max_active_min: z.coerce.number().int().min(5).max(60),
    stores: z.array(z.enum(["lidl", "fresh"])).min(1, "Vyber aspoň jeden obchod."),
  }).safeParse({ name: form.get("name"), max_active_min: form.get("time"), stores: form.getAll("stores") });
  if (!parsed.success) return firstIssue(parsed.error);
  const household = await requireHousehold();
  try {
    const supabase = await serverClient();
    const { error } = await supabase.from("households").update(parsed.data).eq("id", household.id);
    if (error) throw error;
  } catch (error) {
    return { error: errorText(error) };
  }
  if (household.maxActiveMin !== parsed.data.max_active_min) return repairAndGo("/household");
  revalidatePath("/household");
  return { ok: "Uložené." };
}

export async function createInvite(): Promise<{ token: string; expiresAt: string } | { error: string }> {
  try {
    const supabase = await serverClient();
    const row = must(await supabase.rpc("create_invite").single());
    return { token: row.token, expiresAt: row.expires_at };
  } catch (error) {
    return { error: errorText(error) };
  }
}

export async function acceptInvite(_: ActionState, form: FormData): Promise<ActionState> {
  const member = String(form.get("member") ?? "");
  if (!member) return { error: "Vyber, kto si." };
  const supabase = await serverClient();
  const { error } = await supabase.rpc("accept_invite", {
    p_token: String(form.get("token") ?? ""), ...(member === "new" ? {} : { p_member: member }),
  });
  if (error) return { error: errorText(error) };
  redirect(member === "new" ? "/household/member/new?me=1" : "/today");
}

export async function leaveHousehold(): Promise<ActionState> {
  const supabase = await serverClient();
  const { error } = await supabase.rpc("leave_household");
  if (error) return { error: errorText(error) };
  revalidatePath("/", "layout");
  redirect("/welcome");
}
