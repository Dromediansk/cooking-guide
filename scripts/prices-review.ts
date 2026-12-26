/** Vypíše neisté zhody a suroviny bez ceny. Opravuje sa v content/price-rules.json. */
import { content } from "../src/domain/content";
import { priceAdmin } from "../src/server/prices/admin";

const admin = priceAdmin();
if (!admin) throw new Error("Chýba NEXT_PUBLIC_SUPABASE_URL alebo SUPABASE_SECRET_KEY.");
const { data, error } = await admin.from("price_offers").select("*").order("ingredient_id").order("product_name");
if (error) throw new Error(error.message);
const review = data.filter((o) => o.match === "review");
console.log(`Na kontrolu (${review.length}):`);
for (const o of review) console.log(`- ${o.ingredient_id}: „${o.product_name}“ (${o.store}, ${o.source}, ${o.pack_amount} ${o.pack_unit}): ${o.note}`);
const priced = new Set(data.filter((o) => o.match === "matched").map((o) => o.ingredient_id));
console.log(`\nBez ceny (${content.ingredients.length - priced.size} z ${content.ingredients.length}): ${content.ingredients.filter((i) => !priced.has(i.id)).map((i) => i.name).join(", ")}`);
const { data: runs } = await admin.from("price_runs").select("*").order("started_at", { ascending: false }).limit(6);
console.log("\nPosledné behy:");
for (const r of runs ?? []) console.log(`- ${r.started_at} ${r.source}: ${r.status}, ${r.message ?? ""}`);
