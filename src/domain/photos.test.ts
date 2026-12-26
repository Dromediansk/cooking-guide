import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { content } from "./content";
import { validatePhotos } from "./content-schema";
import { photos } from "./photos";

const mealIds = new Set(content.mealById.keys());

describe("fotky", () => {
  it("majú jedlo, autora a povolenú licenciu", () => {
    expect(validatePhotos(photos, mealIds)).toEqual([]);
  });

  it("každé jedlo má fotku a žiadny súbor nie je navyše", () => {
    expect(photos.map((p) => p.mealId).sort()).toEqual([...mealIds].sort());
    expect(readdirSync("public/jedla").sort()).toEqual([...mealIds].map((id) => `${id}.webp`).sort());
  });

  it("odmietne nekomerčnú licenciu, neznáme jedlo a dve fotky pri jednom jedle", () => {
    const photo = { mealId: content.meals[0]!.id, title: "x", author: "x", license: "CC BY 2.0", licenseUrl: "https://x.test", url: "https://x.test", file: "https://x.test", crop: "centre" };
    expect(validatePhotos([photo], mealIds)).toEqual([]);
    expect(validatePhotos([{ ...photo, license: "CC BY-NC 2.0" }], mealIds).join()).toContain("Povolené sú len licencie");
    expect(validatePhotos([{ ...photo, license: "CC BY-ND 2.0" }], mealIds).join()).toContain("Povolené sú len licencie");
    expect(validatePhotos([{ ...photo, mealId: "neexistuje" }], mealIds).join()).toContain("také jedlo neexistuje");
    expect(validatePhotos([photo, photo], mealIds).join()).toContain("dve fotky");
  });
});
