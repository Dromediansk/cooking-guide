import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonymous, cleanup, newHousehold, newPlan, newUser, sql, type TestUser } from "./helpers";

let alice: TestUser, mallory: TestUser;
let home: string, malloryHome: string, plan: string;
let tables: string[];

beforeAll(async () => {
  [alice, mallory] = await Promise.all([newUser(), newUser()]);
  [home, malloryHome] = await Promise.all([newHousehold(alice, "Alice's"), newHousehold(mallory, "Mallory's")]);
  plan = await newPlan(alice);
  const c = alice.client;
  const results = await Promise.all([
    c.rpc("create_invite"),
    c.from("free_slots").insert({ household_id: home, weekday: 6, slot: "obed" }),
    c.from("feedback").insert({ household_id: home, user_id: alice.id, meal_id: "x", value: 1 }),
    c.from("manual_prices").insert({ household_id: home, ingredient_id: "skyr", store: "lidl", price_cents: 99, pack_amount: 400, observed_on: "2026-12-26" }),
    c.rpc("apply_shopping_ops", { p_plan: plan, p_ops: [{ key: "tofu", field: "bought", value: 200, ts: new Date().toISOString() }] }),
  ]);
  for (const r of results) expect(r.error).toBeNull();
  // The list of tables comes from the database, so that the test does not miss a new one.
  const { rows } = await sql.query(`select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'household_id' order by 1`);
  tables = rows.map((r) => r.table_name);
});
afterAll(cleanup);

describe("household isolation", () => {
  it("RLS is on for every table", async () => {
    const { rows } = await sql.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(rows).toEqual([]);
    expect(tables).toHaveLength(10);
  });

  it("a member sees their own rows in every table and nobody else's", async () => {
    for (const table of tables) {
      const { rows } = await sql.query(`select count(*)::int n from public.${table} where household_id = $1`, [home]);
      expect(rows[0].n, `${table} has test data`).toBeGreaterThan(0);
      const mine = await alice.client.from(table).select("household_id");
      expect(mine.error, table).toBeNull();
      expect(mine.data!.length, table).toBe(rows[0].n);
      const theirs = await mallory.client.from(table).select("household_id").eq("household_id", home);
      expect(theirs.data, table).toEqual([]);
    }
    expect((await mallory.client.from("households").select("id")).data).toEqual([{ id: malloryHome }]);
  });

  it("cannot change or delete other households' rows", async () => {
    const snapshot = async () => JSON.stringify(await Promise.all(tables.map(async (t) =>
      (await sql.query(`select to_jsonb(t) j from public.${t} t where household_id = $1 order by 1`, [home])).rows)));
    const before = await snapshot();
    const m = mallory.client;
    for (const table of tables) {
      await m.from(table).delete().eq("household_id", home);
      await m.from(table).update({ household_id: malloryHome }).eq("household_id", home);
    }
    await m.from("households").update({ name: "stolen" }).eq("id", home);
    await m.from("members").update({ name: "stolen" }).eq("household_id", home);
    expect(await snapshot()).toBe(before);
    expect((await sql.query("select name from public.households where id = $1", [home])).rows).toEqual([{ name: "Alice's" }]);
  });

  it("cannot insert anything into another household, not even through functions", async () => {
    const m = mallory.client;
    const member = (await alice.client.from("members").select("id").single()).data!.id;
    const ts = new Date().toISOString();
    const attempts = await Promise.all([
      m.from("plans").insert({ household_id: home, start_date: "2027-03-01", seed: 1 }),
      m.from("plan_entries").insert({ plan_id: plan, household_id: malloryHome, date: "2026-12-29", slot: "obed" }),
      m.from("shopping_items").insert({ plan_id: plan, household_id: home, key: "x" }),
      m.from("shopping_items").insert({ plan_id: plan, household_id: malloryHome, key: "x" }),
      m.from("attendance").insert({ household_id: malloryHome, member_id: member, weekday: 1, slot: "snack" }),
      m.from("feedback").insert({ household_id: home, user_id: mallory.id, meal_id: "x", value: 1 }),
      m.from("household_users").insert({ user_id: mallory.id, household_id: home }),
      m.from("invites").insert({ household_id: home, token_hash: "x", expires_at: ts }),
      m.rpc("save_plan", { p_plan: plan, p_start: "2026-12-28", p_seed: 1, p_version: 1, p_entries: [] }),
      m.rpc("apply_shopping_ops", { p_plan: plan, p_ops: [{ key: "tofu", field: "bought", value: 0, ts }] }),
      m.rpc("remove_member", { p_member: member }),
    ]);
    attempts.forEach((r, i) => expect(r.error, `attempt ${i}`).not.toBeNull());
  });

  it("a member cannot rewrite the account link or vote for someone else", async () => {
    expect((await alice.client.from("members").update({ user_id: mallory.id }).eq("household_id", home)).error).not.toBeNull();
    expect((await alice.client.from("feedback").insert({ household_id: home, user_id: mallory.id, meal_id: "y", value: 1 })).error).not.toBeNull();
    expect((await alice.client.from("invites").select("token_hash")).error).not.toBeNull();
  });

  it("a signed-out visitor sees nothing and cannot call any function", async () => {
    const anon = anonymous();
    for (const table of [...tables, "households", "price_offers", "price_runs"]) expect((await anon.from(table).select("*")).error, table).not.toBeNull();
    const { rows } = await sql.query(`select p.proname from pg_proc p where pronamespace = 'public'::regnamespace
      and (has_function_privilege('anon', p.oid, 'execute'))`);
    expect(rows).toEqual([]);
  });

  it("a signed-in user reads prices but cannot write them", async () => {
    expect((await alice.client.from("price_offers").select("*").limit(1)).error).toBeNull();
    expect((await alice.client.from("price_offers").delete().eq("source", "lidl")).error).not.toBeNull();
    expect((await alice.client.rpc("replace_price_offers", { p_source: "lidl", p_offers: [] })).error).not.toBeNull();
  });
});
