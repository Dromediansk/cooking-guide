import { content } from "../src/domain/content";
import { validateContent, validatePhotos } from "../src/domain/content-schema";
import { mealFacts } from "../src/domain/meals";
import { photoByMeal, photos } from "../src/domain/photos";

const errors = [...validateContent(content.meals, content.ingredients), ...validatePhotos(photos, new Set(content.mealById.keys()))];
if (errors.length > 0) {
  console.error(`The content has ${errors.length} errors:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log(`${content.meals.length} meals, ${content.ingredients.length} ingredients. The format is valid.\n`);
for (const meal of content.meals) {
  const facts = mealFacts(meal, content);
  console.log(`${facts.proteinG.toFixed(0).padStart(4)} g  ${facts.diet.padEnd(12)} ${meal.slots.join("/").padEnd(15)} ${meal.name}${facts.approximate ? " (approximate)" : ""}`);
}
const signed = (ours: number, theirs: number) => `${ours >= theirs ? "+" : ""}${Math.round((ours / theirs - 1) * 100)} %`;
console.log("\nComparison with the source (our portion against what the source states; check the amounts if they differ by more than 25 %):");
for (const meal of content.meals) {
  const { source } = meal;
  if (source.kind === "requested") {
    console.log(`  no source, requested by the product owner: ${meal.name}`);
    continue;
  }
  const { proteinG, kcal } = mealFacts(meal, content);
  const [theirProtein, theirKcal] = [source.proteinG * source.portions, source.kcal * source.portions];
  const flag = Math.max(Math.abs(proteinG / theirProtein - 1), Math.abs(kcal / theirKcal - 1)) > 0.25 ? "!" : " ";
  console.log(`${flag} ${meal.name}: protein ${signed(proteinG, theirProtein)}, kcal ${signed(kcal, theirKcal)}. ${source.site}, ${source.author ?? "author not stated"}. ${source.url}`);
}
console.log("\nUnverified protein (value from product labels, not from USDA):");
for (const i of content.ingredients.filter((x) => !x.verified)) console.log(`- ${i.name}: ${i.protein100g} g/100 g. ${i.source.name}`);
const withoutPhoto = content.meals.filter((m) => !photoByMeal.has(m.id));
console.log(`\nMeals without a photo: ${withoutPhoto.map((m) => m.name).join(", ") || "none"}`);
