import { content } from "../src/domain/content";
import { validateContent } from "../src/domain/content-schema";
import { mealFacts } from "../src/domain/meals";

const errors = validateContent(content.meals, content.ingredients);
if (errors.length > 0) {
  console.error(`Obsah má ${errors.length} chýb:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log(`${content.meals.length} jedál, ${content.ingredients.length} surovín. Tvar je v poriadku.\n`);
for (const meal of content.meals) {
  const facts = mealFacts(meal, content);
  console.log(`${facts.proteinG.toFixed(0).padStart(4)} g  ${facts.diet.padEnd(12)} ${meal.slots.join("/").padEnd(15)} ${meal.name}${facts.approximate ? " (orientačne)" : ""}`);
}
console.log("\nNeoverené bielkoviny (hodnota z etikiet, nie z USDA):");
for (const i of content.ingredients.filter((x) => !x.verified)) console.log(`- ${i.name}: ${i.protein100g} g/100 g. ${i.source.name}`);
