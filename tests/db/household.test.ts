import { afterAll, describe, expect, it } from "vitest";
import { admin, cleanup, ENTRY, newHousehold, newPlan, newUser, sql, type TestUser } from "./helpers";

afterAll(cleanup);
const invite = async (user: TestUser) => {
  const { data, error } = await user.client.rpc("create_invite").single();
  if (error) throw error;
  return (data as { token: string }).token;
};

describe("domácnosť a pozvánky", () => {
  it("prvý člen je prepojený s účtom a má nastavené jedlá", async () => {
    const user = await newUser();
    await newHousehold(user);
    const { data } = await user.client.from("members").select("user_id, attendance(weekday)").single();
    expect(data!.user_id).toBe(user.id);
    expect(data!.attendance).toHaveLength(14);
    await expect(newHousehold(user)).rejects.toMatchObject({ message: "already_in_household" });
  });

  it("pozvaný sa pripojí ako existujúci člen a uvidí domácnosť", async () => {
    const [owner, guest] = await Promise.all([newUser(), newUser()]);
    const home = await newHousehold(owner);
    const { data: child } = await owner.client.rpc("add_member", { p_member: { name: "Janka", diet: "vegan" }, p_slots: ["obed"] });
    const token = await invite(owner);
    const preview = await guest.client.rpc("preview_invite", { p_token: token });
    expect(preview.data).toEqual({ household: "Test", members: [{ id: child, name: "Janka" }] });
    expect((await guest.client.rpc("accept_invite", { p_token: token, p_member: child })).error).toBeNull();
    expect((await guest.client.from("households").select("id")).data).toEqual([{ id: home }]);
    expect((await guest.client.from("members").select("user_id").eq("id", child).single()).data!.user_id).toBe(guest.id);
  });

  it("neplatná, vypršaná a zrušená pozvánka neprejde", async () => {
    const [owner, guest] = await Promise.all([newUser(), newUser()]);
    const home = await newHousehold(owner);
    const accept = async (token: string) => (await guest.client.rpc("accept_invite", { p_token: token })).error?.message;
    expect(await accept("vymyslený")).toBe("invite_invalid");
    const old = await invite(owner);
    const current = await invite(owner);
    expect(await accept(old)).toBe("invite_invalid");
    await sql.query("update public.invites set expires_at = now() - interval '1 second' where household_id = $1", [home]);
    expect(await accept(current)).toBe("invite_invalid");
    expect((await guest.client.rpc("preview_invite", { p_token: current })).data).toBeNull();
    // V databáze nie je token v čitateľnej podobe.
    const { rows } = await sql.query("select token_hash from public.invites where household_id = $1", [home]);
    expect(rows[0].token_hash).not.toContain(current);
  });

  it("odobratý člen stratí prístup, posledný odchádzajúci domácnosť zmaže", async () => {
    const [owner, guest] = await Promise.all([newUser(), newUser()]);
    const home = await newHousehold(owner);
    const { data: member } = await owner.client.rpc("add_member", { p_member: { name: "Hosť", diet: "vegan" }, p_slots: [] });
    await guest.client.rpc("accept_invite", { p_token: await invite(owner), p_member: member });
    expect((await owner.client.rpc("remove_member", { p_member: member })).error).toBeNull();
    expect((await guest.client.from("households").select("id")).data).toEqual([]);
    expect((await owner.client.rpc("leave_household")).error).toBeNull();
    expect((await admin.from("households").select("id").eq("id", home)).data).toEqual([]);
  });
});

describe("plán a nákup", () => {
  it("odmietne prepísať novšiu verziu a prekrývajúce sa týždne", async () => {
    const user = await newUser();
    await newHousehold(user);
    const plan = await newPlan(user);
    const save = (version: number) => user.client.rpc("save_plan", { p_plan: plan, p_start: ENTRY.date, p_seed: 2, p_version: version, p_entries: [ENTRY] });
    expect((await save(1)).error).toBeNull();
    expect((await save(1)).error?.message).toBe("plan_changed");
    await expect(newPlan(user, "2027-01-03")).rejects.toBeTruthy();
    await expect(newPlan(user, "2027-01-04")).resolves.toBeTruthy();
  });

  it("zlúči zmeny po poliach: novšia vyhráva, opakovanie a poradie nevadí", async () => {
    const user = await newUser();
    await newHousehold(user);
    const plan = await newPlan(user);
    const apply = async (...ops: object[]) => expect((await user.client.rpc("apply_shopping_ops", { p_plan: plan, p_ops: ops })).error).toBeNull();
    const row = async () => (await user.client.from("shopping_items").select("bought, at_home, name, deleted").eq("key", "k").single()).data;
    const older = { key: "k", field: "bought", value: 5, ts: "2026-12-20T10:00:00.000Z" };
    const newer = { key: "k", field: "bought", value: 0, ts: "2026-12-20T10:05:00.000Z" };
    await apply(newer);
    await apply(older, { key: "k", field: "atHome", value: true, ts: "2026-12-20T09:00:00.000Z" });
    await apply(older);
    expect(await row()).toMatchObject({ bought: 0, at_home: true });
    // Hodiny o rok napred nesmú zablokovať neskoršie zmeny.
    await apply({ ...newer, value: 7, ts: "2099-01-01T00:00:00.000Z" });
    await apply({ ...newer, value: 9, ts: new Date(Date.now() + 1000).toISOString() });
    expect(await row()).toMatchObject({ bought: 9 });
  });
});
