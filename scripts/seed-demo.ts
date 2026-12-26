/** Založí ukážkovú domácnosť zo zadania v LOKÁLNOM Supabase a vypíše, ako sa do nej prihlásiť. */
import { createClient } from "@supabase/supabase-js";
import { SAMPLE_MEMBERS, SAMPLE_SCHEDULE } from "../src/domain/sample";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Ukážkové dáta sa dajú vložiť iba do lokálneho Supabase.");
const options = { auth: { persistSession: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, options);
const email = "ukazka@example.test";
const password = crypto.randomUUID();

const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
if (listError) throw listError;
const old = list.users.find((u) => u.email === email);
if (old) {
  const { data: membership } = await admin.from("household_users").select("household_id").eq("user_id", old.id).maybeSingle();
  if (membership) await admin.from("households").delete().eq("id", membership.household_id);
  await admin.auth.admin.deleteUser(old.id);
}
const { error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (createError) throw createError;

const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, options);
const check = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data;
};
const { error: signInError } = await client.auth.signInWithPassword({ email, password });
if (signInError) throw signInError;
const member = (m: (typeof SAMPLE_MEMBERS)[number]) => ({ name: m.name, diet: m.diet, allergies: m.allergies, disliked: m.disliked, protein_goal_g: m.proteinGoalG });
const slotsOf = (id: string) => [...new Set(SAMPLE_SCHEDULE.attendance.filter((a) => a.memberId === id).map((a) => a.slot))];
const [first, second] = SAMPLE_MEMBERS as [(typeof SAMPLE_MEMBERS)[number], (typeof SAMPLE_MEMBERS)[number]];
const household = check(await client.rpc("create_household", { p_name: "Ukážka", p_member: member(first), p_slots: slotsOf(first.id) }));
check(await client.rpc("add_member", { p_member: member(second), p_slots: slotsOf(second.id) }));
check(await client.from("free_slots").insert(SAMPLE_SCHEDULE.freeSlots.map((f) => ({ household_id: household, ...f }))));
console.log(`Ukážková domácnosť je pripravená.
1. Otvor appku a zadaj e-mail ${email}
2. Prihlasovací e-mail nájdeš v lokálnej schránke http://127.0.0.1:54524`);
