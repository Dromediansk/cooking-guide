import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Schedule } from "@/domain/schedule";
import type { Diet, Member, Slot } from "@/domain/types";
import { serverClient } from "@/lib/supabase/server";

export interface HouseholdMember extends Member {
  userId: string | null;
}

export interface Household {
  id: string;
  name: string;
  maxActiveMin: number;
  stores: string[];
  members: HouseholdMember[];
  schedule: Schedule;
}

/** Chyba databázy nesmie vyzerať ako prázdny výsledok. */
export function must<T>(result: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (result.error) throw new Error(result.error.message);
  return result.data as NonNullable<T>;
}

export const currentUserId = cache(async () => {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/prihlasenie");
  return data.claims.sub;
});

/** Vždy číta z databázy. Akcie po zápise nesmú pracovať so zapamätaným stavom, inak by plán ignoroval novú alergiu. */
export async function fetchHousehold(): Promise<Household | null> {
  await currentUserId();
  const supabase = await serverClient();
  // RLS vráti najviac vlastnú domácnosť.
  const { data: row, error } = await supabase.from("households")
    .select("id, name, max_active_min, stores, members(*), attendance:members(attendance(member_id, weekday, slot)), free_slots(weekday, slot)")
    .order("created_at", { referencedTable: "members" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    maxActiveMin: row.max_active_min,
    stores: row.stores,
    members: row.members.map((m) => ({
      id: m.id, name: m.name, diet: m.diet as Diet, allergies: m.allergies, disliked: m.disliked,
      proteinGoalG: m.protein_goal_g, userId: m.user_id,
    })),
    schedule: {
      attendance: row.attendance.flatMap((m) => m.attendance).map((a) => ({ memberId: a.member_id, weekday: a.weekday, slot: a.slot as Slot })),
      freeSlots: row.free_slots.map((f) => ({ weekday: f.weekday, slot: f.slot as Slot })),
    },
  };
}

/** Pre stránky: jedno načítanie na zobrazenie. */
export const loadHousehold = cache(fetchHousehold);

export async function requireHousehold(): Promise<Household> {
  return (await loadHousehold()) ?? redirect("/vitajte");
}
