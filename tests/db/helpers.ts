import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import pg from "pg";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
if (!url || !/127\.0\.0\.1|localhost/.test(url)) throw new Error("Testy databázy bežia iba nad lokálnym Supabase (npm run db:start && npm run db:env).");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, options);
export const anonymous = () => createClient(url, publishable, options);
export const sql = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 4 });

export interface TestUser {
  id: string;
  client: SupabaseClient;
}

const created: string[] = [];
export async function newUser(): Promise<TestUser> {
  const email = `test-${randomUUID()}@example.test`;
  const password = randomUUID();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  created.push(data.user.id);
  const client = createClient(url, publishable, options);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

/** Zmaže iba to, čo vytvoril tento súbor testov. */
export async function cleanup() {
  const { rows } = await sql.query("select distinct household_id as id from public.household_users where user_id = any($1)", [created]);
  await sql.query("delete from public.households where id = any($1)", [rows.map((r) => r.id)]);
  for (const id of created) await admin.auth.admin.deleteUser(id);
  await sql.end();
}

export async function newHousehold(user: TestUser, name = "Test") {
  const { data, error } = await user.client.rpc("create_household", {
    p_name: name, p_member: { name: "Prvý", diet: "omnivore", protein_goal_g: 100 }, p_slots: ["obed", "vecera"],
  });
  if (error) throw error;
  return data as string;
}

export const ENTRY = { date: "2026-12-28", slot: "obed", meal_id: "tofu-edamame-ryza", eater_ids: [], locked: false, free: false, empty_reason: null, seen: [] };
export async function newPlan(user: TestUser, start = "2026-12-28") {
  const { data, error } = await user.client.rpc("save_plan", { p_plan: null, p_start: start, p_seed: 1, p_version: 0, p_entries: [{ ...ENTRY, date: start }] });
  if (error) throw error;
  return data as string;
}
