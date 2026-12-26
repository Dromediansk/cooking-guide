import { describe, expect, it } from "vitest";
import { content } from "./content";
import { validateContent } from "./content-schema";
import { mealFacts } from "./meals";
import { DIETS, type Slot } from "./types";

const inSlot = (slot: Slot) => content.meals.filter((m) => m.slots.includes(slot));

describe("content", () => {
  it("has a valid format and references", () => {
    expect(validateContent(content.meals, content.ingredients)).toEqual([]);
  });

  it("meets the required numbers of meals", () => {
    expect(content.meals.length).toBeGreaterThanOrEqual(30);
    expect(inSlot("ranajky").length).toBeGreaterThanOrEqual(6);
    expect(inSlot("obed").length).toBeGreaterThanOrEqual(12);
    expect(inSlot("vecera").length).toBeGreaterThanOrEqual(8);
    expect(inSlot("snack").length).toBeGreaterThanOrEqual(4);
    const pescetarian = content.meals.filter((m) => DIETS.indexOf(mealFacts(m, content).diet) <= DIETS.indexOf("pescetarian"));
    expect(pescetarian.length).toBeGreaterThanOrEqual(20);
  });

  it("contains the meals the product owner asked for", () => {
    const uses = (...ids: string[]) =>
      content.meals.find((m) => ids.every((id) => m.ingredients.some((i) => i.id === id)));
    expect(uses("skyr", "vlocky", "banan")).toBeDefined();
    expect(uses("tofu", "edamame", "ryza")?.keepsDays).toBe(2);
    expect(uses("losos", "uhorka", "mrkva", "ryza")).toBeDefined();
    expect(uses("cestoviny-sosovicove", "tuniak")).toBeDefined();
    expect(uses("tortilla", "krevety", "fazula")).toBeDefined();
    expect(uses("tortilla", "sardinky", "cottage")).toBeDefined();
    expect(uses("vajcia", "cottage", "chlieb")).toBeDefined();
    expect(uses("tofu-udene", "hummus", "chlieb")).toBeDefined();
    expect(uses("puding")).toBeDefined();
  });

  it("calculates protein, allergens and diet from ingredients", () => {
    const facts = mealFacts(content.mealById.get("tortilly-sardinky-cottage")!, content);
    // 2×62 g tortilla × 8,01 + 90 g × 24,6 + 80 g × 11,1 + 50 g × 1,23 + 0,25×80 g × 1,1
    expect(facts.proteinG).toBeCloseTo(9.93 + 22.14 + 8.88 + 0.615 + 0.22, 1);
    expect(facts.diet).toBe("pescetarian");
    expect([...facts.allergens].sort()).toEqual(["lepok", "mlieko", "ryby"]);
  });

  it("every meal has a source, except those the product owner asked for", () => {
    const own = content.meals.filter((m) => m.source.kind === "requested").map((m) => m.id);
    expect(own.sort()).toEqual(["proteinovy-puding", "skyr-vlocky-ovocie", "tofu-edamame-ryza", "tortilly-krevety-fazula", "tortilly-sardinky-cottage", "udene-tofu-hummus-chlieb"]);
    expect(validateContent([{ ...content.meals[0]!, source: undefined }], content.ingredients).join()).toContain("source");
    const recipe = content.meals.find((m) => m.source.kind === "recipe")!;
    expect(validateContent([{ ...recipe, source: { ...recipe.source, url: "http://x.test" } }], content.ingredients).join()).toContain("https");
  });

  it("cooked rice is not eaten for more than two days", () => {
    const rice = content.meals.filter((m) => m.ingredients.some((i) => i.id === "ryza"));
    expect(rice.length).toBeGreaterThan(0);
    for (const m of rice) expect(m.keepsDays, m.id).toBeLessThanOrEqual(2);
  });

  it("has no ingredients that no meal uses", () => {
    const used = new Set(content.meals.flatMap((m) => m.ingredients.map((i) => i.id)));
    expect(content.ingredients.filter((i) => !used.has(i.id)).map((i) => i.id)).toEqual([]);
  });

  it("names a mismatch in the data clearly", () => {
    const broken = [{ ...content.meals[0]!, steps: ["a", "b", "c", "d"], ingredients: [{ id: "missing", amount: 1 }] }];
    expect(validateContent(broken, content.ingredients).join()).toContain("steps");
    expect(validateContent([{ ...broken[0]!, steps: ["a"] }], content.ingredients).join()).toContain("unknown ingredient missing");
  });
});
