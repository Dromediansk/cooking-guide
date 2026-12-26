import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { content } from "./content";
import { generateWeek } from "./generator";
import { formatPacks } from "./labels";
import { seededRandom } from "./random";
import { SAMPLE_MEMBERS, SAMPLE_SCHEDULE } from "./sample";
import { slotsForWeek } from "./schedule";
import { applyOp, boughtAmount, packsFor, shoppingNeeds, shoppingRows, withPendingOps, type ItemOp, type ItemState } from "./shopping";
import { DEPARTMENTS, type PlanEntry } from "./types";

const entry = (over: Partial<PlanEntry>): PlanEntry =>
  ({ date: "2026-12-28", slot: "obed", mealId: "tofu-edamame-ryza", eaterIds: ["a"], locked: false, free: false, emptyReason: null, ...over });

describe("nákupný zoznam", () => {
  it("sčíta porcie podľa počtu ľudí pri každom jedle a zaokrúhli na balenia", () => {
    const needs = shoppingNeeds([
      entry({ eaterIds: ["a", "b"] }),
      entry({ date: "2026-12-29" }),
      entry({ date: "2026-12-30", mealId: "krevety-edamame-ryza" }),
      entry({ date: "2026-12-31", mealId: null, free: true }),
    ], content);
    const by = (id: string) => needs.find((n) => n.ingredientId === id)!;
    expect(by("tofu").needed).toBe(3 * 180);
    expect(packsFor(by("tofu").needed, by("tofu").packSize)).toBe(3);
    expect(by("edamame").needed).toBe(3 * 120 + 120);
    expect(by("edamame").uses.map((u) => u.portions)).toEqual([2, 1, 1]);
    expect(by("krevety").needed).toBe(150);
  });

  it("presne zodpovedá vygenerovanému plánu", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const entries = generateWeek({ slots: slotsForWeek("2026-12-28", SAMPLE_SCHEDULE), members: SAMPLE_MEMBERS, maxActiveMin: 15, feedback: {}, promoIngredientIds: [], recentMealIds: [] }, seed, content);
      // Nezávislý prepočet: človek po človeku.
      const expected = new Map<string, number>();
      for (const e of entries) for (const person of e.eaterIds) {
        expect(person).toBeTruthy();
        for (const i of (e.mealId ? content.mealById.get(e.mealId)!.ingredients : [])) expected.set(i.id, (expected.get(i.id) ?? 0) + i.amount);
      }
      const needs = shoppingNeeds(entries, content);
      expect(needs.map((n) => n.ingredientId).sort()).toEqual([...expected.keys()].sort());
      for (const n of needs) {
        expect(n.needed).toBeCloseTo(expected.get(n.ingredientId)!, 5);
        const packs = packsFor(n.needed, n.packSize);
        expect(packs * n.packSize).toBeGreaterThanOrEqual(n.needed - 1e-6);
        expect((packs - 1) * n.packSize).toBeLessThan(n.needed);
      }
    }
  });

  it("nenechá chybu plávajúcej čiarky pridať balenie navyše", () => {
    expect(packsFor(0.1 + 0.2, 0.3)).toBe(1);
    expect(packsFor(3, 3)).toBe(1);
  });

  it("je zoradený podľa oddelení", () => {
    const needs = shoppingNeeds([entry({}), entry({ slot: "vecera", mealId: "omeleta-hrasok-cottage" })], content);
    const order = needs.map((n) => DEPARTMENTS.indexOf(n.department));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("po zväčšení plánu vráti kúpenú položku len s chýbajúcim množstvom", () => {
    const before = shoppingNeeds([entry({})], content);
    const tofu = before.find((n) => n.ingredientId === "tofu")!;
    const op: ItemOp = { key: "tofu", ts: "2026-12-28T10:00:00.000Z", field: "bought", value: boughtAmount(tofu, 0) };
    const states = withPendingOps([], [op]);
    expect(shoppingRows(before, states).find((r) => r.key === "tofu")).toMatchObject({ status: "bought", remaining: 0 });
    const after = shoppingNeeds([entry({ eaterIds: ["a", "b"] })], content);
    expect(shoppingRows(after, states).find((r) => r.key === "tofu")).toMatchObject({ status: "todo", topUp: true, remaining: 160, packs: 1 });
  });

  it("vlastnú položku ukáže, odškrtne aj zmaže", () => {
    const key = "vlastna:1";
    const add: ItemOp = { key, name: "Toaletný papier", ts: "2026-12-28T10:00:00.000Z", field: "bought", value: 0 };
    const rows = (ops: ItemOp[]) => shoppingRows([], withPendingOps([], ops));
    expect(rows([add])).toMatchObject([{ name: "Toaletný papier", department: "vlastne", status: "todo" }]);
    expect(rows([add, { ...add, ts: "2026-12-28T10:01:00.000Z", value: 1 }])).toMatchObject([{ status: "bought" }]);
    expect(rows([add, { key, ts: "2026-12-28T10:02:00.000Z", field: "deleted", value: true }])).toEqual([]);
  });
});

describe("zosúladenie zmien z viacerých zariadení", () => {
  const opArb: fc.Arbitrary<ItemOp> = fc.tuple(fc.constantFrom("tofu", "ryza"), fc.integer({ min: 0, max: 50 }), fc.boolean())
    .map(([key, t, bought]) => {
      const ts = `2026-12-28T10:00:${String(t).padStart(2, "0")}.000Z`;
      // Rovnaký čas nesie rovnakú hodnotu, inak by poradie nebolo určené.
      return bought ? { key, ts, field: "bought", value: t % 3 } : { key, ts, field: "atHome", value: t % 2 === 0 };
    });

  it("výsledok nezávisí od poradia ani od opakovania zmien", () => {
    fc.assert(fc.property(fc.array(opArb, { maxLength: 15 }), fc.nat(), (ops, seed) => {
      const random = seededRandom(seed);
      const run = (list: ItemOp[]) => {
        const states = new Map<string, ItemState>();
        for (const op of list) states.set(op.key, applyOp(states.get(op.key), op));
        return Object.fromEntries([...states].sort(([a], [b]) => (a < b ? -1 : 1)));
      };
      const shuffled = [...ops, ...ops].map((op) => ({ op, k: random() })).sort((a, b) => a.k - b.k).map((x) => x.op);
      expect(run(shuffled)).toEqual(run(ops));
    }));
  });

  it("zmena jedného poľa neprepíše iné", () => {
    const states = withPendingOps([], [
      { key: "ryza", ts: "2026-12-28T10:00:05.000Z", field: "atHome", value: true },
      { key: "ryza", ts: "2026-12-28T10:00:01.000Z", field: "bought", value: 1000 },
    ]);
    expect(states.get("ryza")).toMatchObject({ atHome: true, bought: 1000 });
  });
});

describe("zápis balení", () => {
  it("je taký, ako by ho človek napísal na lístok", () => {
    expect(formatPacks(3, { size: 1, label: "ks" }, "ks")).toBe("3 ks");
    expect(formatPacks(2, { size: 1000, label: "kg" }, "g")).toBe("2 kg");
    expect(formatPacks(1, { size: 1000, label: "liter" }, "ml")).toBe("1 l");
    expect(formatPacks(2, { size: 400, label: "kelímok" }, "g")).toBe("2 × kelímok 400 g");
    expect(formatPacks(1, { size: 6, label: "balenie 6 ks" }, "ks")).toBe("1 × balenie 6 ks");
    expect(formatPacks(2, { size: 112, label: "konzerva (112 g po odkvapkaní)" }, "g")).toBe("2 × konzerva (112 g po odkvapkaní)");
  });
});
