import { describe, expect, it } from "vitest";
import { content } from "./content";
import { validateContent } from "./content-schema";
import { mealFacts } from "./meals";
import { DIETS, type Slot } from "./types";

const inSlot = (slot: Slot) => content.meals.filter((m) => m.slots.includes(slot));

describe("obsah", () => {
  it("má platný tvar a odkazy", () => {
    expect(validateContent(content.meals, content.ingredients)).toEqual([]);
  });

  it("splní požadované počty jedál", () => {
    expect(content.meals.length).toBeGreaterThanOrEqual(30);
    expect(inSlot("ranajky").length).toBeGreaterThanOrEqual(6);
    expect(inSlot("obed").length).toBeGreaterThanOrEqual(12);
    expect(inSlot("vecera").length).toBeGreaterThanOrEqual(8);
    expect(inSlot("snack").length).toBeGreaterThanOrEqual(4);
    const pescetarian = content.meals.filter((m) => DIETS.indexOf(mealFacts(m, content).diet) <= DIETS.indexOf("pescetarian"));
    expect(pescetarian.length).toBeGreaterThanOrEqual(20);
  });

  it("obsahuje jedlá zo zadania", () => {
    const uses = (...ids: string[]) =>
      content.meals.find((m) => ids.every((id) => m.ingredients.some((i) => i.id === id)));
    expect(uses("skyr", "vlocky", "banan")).toBeDefined();
    expect(uses("tofu", "edamame", "ryza")?.keepsDays).toBe(2);
    expect(uses("losos", "zelenina-mix", "ryza")).toBeDefined();
    expect(uses("cestoviny-sosovicove", "tuniak")).toBeDefined();
    expect(uses("tortilla", "krevety", "fazula")).toBeDefined();
    expect(uses("tortilla", "sardinky", "cottage")).toBeDefined();
    expect(uses("vajcia", "cottage", "chlieb")).toBeDefined();
    expect(uses("tofu-udene", "hummus", "chlieb")).toBeDefined();
    expect(uses("puding")).toBeDefined();
  });

  it("počíta bielkoviny, alergény a diétu zo surovín", () => {
    const facts = mealFacts(content.mealById.get("tortilly-sardinky-cottage")!, content);
    // 2×62 g tortilla × 8,01 + 90 g × 24,6 + 80 g × 11,1 + 50 g × 1,23 + 0,25×80 g × 1,1
    expect(facts.proteinG).toBeCloseTo(9.93 + 22.14 + 8.88 + 0.615 + 0.22, 1);
    expect(facts.diet).toBe("pescetarian");
    expect([...facts.allergens].sort()).toEqual(["lepok", "mlieko", "ryby"]);
  });

  it("nesúlad v dátach pomenuje zrozumiteľne", () => {
    const broken = [{ ...content.meals[0]!, steps: ["a", "b", "c", "d"], ingredients: [{ id: "neexistuje", amount: 1 }] }];
    expect(validateContent(broken, content.ingredients).join()).toContain("steps");
    expect(validateContent([{ ...broken[0]!, steps: ["a"] }], content.ingredients).join()).toContain("neznáma surovina neexistuje");
  });
});
