import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { content } from "./content";
import { validatePhotos } from "./content-schema";
import { photos } from "./photos";

const mealIds = new Set(content.mealById.keys());

describe("photos", () => {
  it("have a meal, an author and an allowed licence", () => {
    expect(validatePhotos(photos, mealIds)).toEqual([]);
  });

  it("every meal has a photo and there are no extra files", () => {
    expect(photos.map((p) => p.mealId).sort()).toEqual([...mealIds].sort());
    expect(readdirSync("public/meals").sort()).toEqual([...mealIds].map((id) => `${id}.webp`).sort());
  });

  it("rejects a non-commercial licence, an unknown meal and two photos of one meal", () => {
    const photo = { mealId: content.meals[0]!.id, title: "x", author: "x", license: "CC BY 2.0", licenseUrl: "https://x.test", url: "https://x.test", file: "https://x.test", crop: "centre" };
    expect(validatePhotos([photo], mealIds)).toEqual([]);
    expect(validatePhotos([{ ...photo, license: "CC BY-NC 2.0" }], mealIds).join()).toContain("Only these licences are allowed");
    expect(validatePhotos([{ ...photo, license: "CC BY-ND 2.0" }], mealIds).join()).toContain("Only these licences are allowed");
    expect(validatePhotos([{ ...photo, mealId: "missing" }], mealIds).join()).toContain("no such meal");
    expect(validatePhotos([photo, photo], mealIds).join()).toContain("two photos");
  });
});
