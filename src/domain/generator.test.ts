import { describe, expect, it } from "vitest";
import { content } from "./content";
import { cookings } from "./cooking";
import { addDays } from "./dates";
import { candidatesFor, generateWeek, swapMeal, type GeneratorInput } from "./generator";
import { memberDayProtein } from "./protein";
import { SAMPLE_MEMBERS, SAMPLE_SCHEDULE } from "./sample";
import { slotsForUpdate, slotsForWeek } from "./schedule";
import { expectSafe, sampleInput, START } from "./test-helpers";
import type { PlanEntry } from "./types";

const ids = (entries: PlanEntry[]) => entries.map((e) => e.mealId);

describe("ukážková domácnosť", () => {
  it("má pri 60 seedoch každý deň bez voľného jedla 117 až 160 g bielkovín", () => {
    for (let seed = 1; seed <= 60; seed++) {
      // Plán môže začať v ktorýkoľvek deň týždňa.
      const start = addDays(START, seed % 7);
      const slots = slotsForWeek(start, SAMPLE_SCHEDULE);
      const entries = generateWeek(sampleInput({ slots }), seed, content);
      for (const date of new Set(entries.map((e) => e.date))) {
        if (entries.some((e) => e.date === date && e.free)) continue;
        const { totalG } = memberDayProtein(entries, date, SAMPLE_MEMBERS[0]!, content);
        expect(totalG, `seed ${seed}, ${date}`).toBeGreaterThanOrEqual(117);
        expect(totalG, `seed ${seed}, ${date}`).toBeLessThanOrEqual(160);
      }
    }
  }, 60_000);

  it("rovnaký vstup a seed dajú rovnaký výsledok, iný seed iný týždeň", () => {
    const first = generateWeek(sampleInput(), 42, content);
    expect(generateWeek(sampleInput(), 42, content)).toEqual(first);
    // Poradie vstupu nehrá rolu.
    const slots = slotsForWeek(START, SAMPLE_SCHEDULE).reverse().map((s) => ({ ...s, eaterIds: [...s.eaterIds].reverse() }));
    expect(generateWeek(sampleInput({ slots }), 42, content)).toEqual(first);
    expect(ids(generateWeek(sampleInput(), 43, content))).not.toEqual(ids(first));
  });

  it("nemení vstup", () => {
    const input = sampleInput();
    const copy = structuredClone(input);
    generateWeek(input, 5, content);
    expect(input).toEqual(copy);
  });

  it("plánuje pestro: najviac 2 varenia toho istého, aspoň 10 rôznych jedál", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const entries = generateWeek(sampleInput(), seed, content);
      expect(new Set(ids(entries).filter(Boolean)).size).toBeGreaterThanOrEqual(10);
      for (const date of new Set(entries.map((e) => e.date))) {
        const day = ids(entries.filter((e) => e.date === date)).filter(Boolean);
        expect(new Set(day).size, date).toBe(day.length);
      }
      const mains = cookings(entries, content).filter((c) => c.entries.some((e) => e.slot === "obed" || e.slot === "vecera"));
      for (const { mealId } of mains) expect(mains.filter((c) => c.mealId === mealId).length, mealId).toBeLessThanOrEqual(2);
    }
  });
});

describe("mäkké pravidlá", () => {
  const share = (over: Partial<GeneratorInput>, match: (mealId: string) => boolean) => {
    let hits = 0;
    for (let seed = 1; seed <= 12; seed++) hits += ids(generateWeek(sampleInput(over), seed, content)).filter((id) => id && match(id)).length;
    return hits;
  };

  it("👎 jedlo prakticky vyradí a 👍 ho zvýhodní", () => {
    const id = "tofu-edamame-ryza";
    const neutral = share({}, (m) => m === id);
    expect(neutral).toBeGreaterThan(0);
    expect(share({ feedback: { [id]: -1 } }, (m) => m === id)).toBe(0);
    expect(share({ feedback: { [id]: 2 } }, (m) => m === id)).toBeGreaterThan(neutral);
  });

  it("surovina v akcii sa použije častejšie", () => {
    const usesSalmon = (m: string) => content.mealById.get(m)!.ingredients.some((i) => i.id === "losos");
    expect(share({ promoIngredientIds: ["losos"] }, usesSalmon)).toBeGreaterThanOrEqual(share({}, usesSalmon));
  });

  it("neobľúbenej surovine sa vyhne, kým sa dá", () => {
    const members = SAMPLE_MEMBERS.map((m) => (m.id === "b" ? { ...m, disliked: ["tofu", "losos"] } : m));
    for (let seed = 1; seed <= 8; seed++) {
      for (const e of generateWeek(sampleInput({ members }), seed, content)) {
        if (!e.mealId || !e.eaterIds.includes("b")) continue;
        const used = content.mealById.get(e.mealId)!.ingredients.map((i) => i.id);
        expect(used).not.toContain("tofu");
        expect(used).not.toContain("losos");
      }
    }
  });
});

describe("varenie do zásoby", () => {
  const entry = (day: number, mealId: string): PlanEntry =>
    ({ date: addDays(START, day), slot: "obed", mealId, eaterIds: ["a"], locked: false, free: false, emptyReason: null });

  it("jedno varenie nepokryje viac dní, než jedlo vydrží", () => {
    const two = cookings([0, 1, 2].map((d) => entry(d, "tofu-edamame-ryza")), content);
    expect(two.map((c) => c.entries.length)).toEqual([2, 1]);
    const three = cookings([0, 1, 2, 3].map((d) => entry(d, "polievka-cervena-sosovica")), content);
    expect(three.map((c) => [c.cookDate, c.entries.length])).toEqual([[START, 3], [addDays(START, 3), 1]]);
    expect(cookings([entry(0, "losos-zelenina-ryza"), entry(1, "losos-zelenina-ryza")], content)).toHaveLength(2);
  });

  it("generátor ho naozaj využíva", () => {
    let batches = 0;
    for (let seed = 1; seed <= 5; seed++) {
      batches += cookings(generateWeek(sampleInput(), seed, content), content).filter((c) => new Set(c.entries.map((e) => e.date)).size > 1).length;
    }
    expect(batches).toBeGreaterThan(0);
  });
});

describe("zámok, výmena a oprava plánu", () => {
  const week = generateWeek(sampleInput(), 3, content);

  it("pregenerovanie nechá zamknuté a minulosť", () => {
    const locked = week.map((e, i) => ({ ...e, locked: i === 12 && !!e.mealId }));
    expect(locked.some((e) => e.locked)).toBe(true);
    const today = addDays(START, 2);
    const slots = slotsForUpdate(START, SAMPLE_SCHEDULE, locked, today, "regenerate");
    const next = generateWeek(sampleInput({ slots, recentMealIds: ids(week).filter((x) => x !== null) }), 4, content);
    expect(next.filter((e) => e.date < today)).toEqual(locked.filter((e) => e.date < today));
    const target = locked.find((e) => e.locked)!;
    expect(next).toContainEqual(target);
    expect(ids(next)).not.toEqual(ids(week));
  });

  it("nová alergia vymení aj zamknuté jedlo, ostatné nechá", () => {
    const locked = week.map((e) => ({ ...e, locked: !!e.mealId }));
    const members = SAMPLE_MEMBERS.map((m) => (m.id === "a" ? { ...m, allergies: ["mlieko"] } : m));
    const fixed = generateWeek(sampleInput({ members, slots: slotsForUpdate(START, SAMPLE_SCHEDULE, locked, START, "repair") }), 3, content);
    expectSafe(fixed, members, 15);
    const kept = fixed.filter((e, i) => e.mealId && e.mealId === week[i]!.mealId).length;
    expect(kept).toBeGreaterThan(0);
    expect(kept).toBeLessThan(week.length);
    for (const [i, e] of fixed.entries()) if (e.mealId !== week[i]!.mealId) expect(e.locked).toBe(false);
  });

  it("jednorazové „jeme vonku“ prežije pregenerovanie", () => {
    const away = week.map((e, i) => (i === 0 ? { ...e, mealId: null, free: true, locked: true } : e));
    const slots = slotsForUpdate(START, SAMPLE_SCHEDULE, away, START, "regenerate");
    expect(generateWeek(sampleInput({ slots }), 9, content)[0]).toMatchObject({ free: true, mealId: null });
  });

  it("opakovaná výmena ukáže všetky možnosti skôr, než sa začne opakovať", () => {
    const target = week.find((e) => e.slot === "snack")!;
    const options = candidatesFor("snack", [SAMPLE_MEMBERS[0]!], 15, content).meals.length;
    let entries = week;
    let seen: string[] = [];
    const shown = [target.mealId!];
    for (let i = 0; i < options - 1; i++) {
      const result = swapMeal(entries, target, seen, sampleInput(), 3, content)!;
      shown.push(result.mealId);
      seen = result.seen;
      entries = entries.map((e) => (e.date === target.date && e.slot === target.slot ? { ...e, mealId: result.mealId } : e));
    }
    expect(new Set(shown).size).toBe(options);
    expect(swapMeal(entries, target, seen, sampleInput(), 3, content)).not.toBeNull();
  });
});
