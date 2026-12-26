import { content } from "../src/domain/content";
import { validateContent, validatePhotos } from "../src/domain/content-schema";
import { mealFacts } from "../src/domain/meals";
import { photoByMeal, photos } from "../src/domain/photos";

const errors = [...validateContent(content.meals, content.ingredients), ...validatePhotos(photos, new Set(content.mealById.keys()))];
if (errors.length > 0) {
  console.error(`Obsah má ${errors.length} chýb:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log(`${content.meals.length} jedál, ${content.ingredients.length} surovín. Tvar je v poriadku.\n`);
for (const meal of content.meals) {
  const facts = mealFacts(meal, content);
  console.log(`${facts.proteinG.toFixed(0).padStart(4)} g  ${facts.diet.padEnd(12)} ${meal.slots.join("/").padEnd(15)} ${meal.name}${facts.approximate ? " (orientačne)" : ""}`);
}
const signed = (ours: number, theirs: number) => `${ours >= theirs ? "+" : ""}${Math.round((ours / theirs - 1) * 100)} %`;
console.log("\nPorovnanie so zdrojom (naša porcia oproti tomu, čo uvádza zdroj; pri rozdiele nad 25 % skontroluj množstvá):");
for (const meal of content.meals) {
  const { source } = meal;
  if (source.kind === "zadanie") {
    console.log(`  bez zdroja, jedlo zo zadania: ${meal.name}`);
    continue;
  }
  const { proteinG, kcal } = mealFacts(meal, content);
  const [theirProtein, theirKcal] = [source.proteinG * source.portions, source.kcal * source.portions];
  const flag = Math.max(Math.abs(proteinG / theirProtein - 1), Math.abs(kcal / theirKcal - 1)) > 0.25 ? "!" : " ";
  console.log(`${flag} ${meal.name}: bielkoviny ${signed(proteinG, theirProtein)}, kcal ${signed(kcal, theirKcal)}. ${source.site}, ${source.author ?? "autor neuvedený"}. ${source.url}`);
}
console.log("\nNeoverené bielkoviny (hodnota z etikiet, nie z USDA):");
for (const i of content.ingredients.filter((x) => !x.verified)) console.log(`- ${i.name}: ${i.protein100g} g/100 g. ${i.source.name}`);
const withoutPhoto = content.meals.filter((m) => !photoByMeal.has(m.id));
console.log(`\nJedlá bez fotky: ${withoutPhoto.map((m) => m.name).join(", ") || "žiadne"}`);
