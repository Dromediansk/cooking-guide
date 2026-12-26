import { z } from "zod";
import rulesJson from "@content/price-rules.json";
import type { Content } from "@/domain/content";
import type { RawOffer } from "./types";

const ruleSchema = z.strictObject({
  ingredient: z.string(),
  source: z.enum(["ceny-slovensko", "lidl"]),
  types: z.array(z.string()).optional(),
  include: z.string().optional(),
  exclude: z.string().optional(),
  category: z.string().optional(),
  excludeCategory: z.string().optional(),
  loose: z.boolean().optional(),
  ownPack: z.boolean().optional(),
  certain: z.boolean(),
});
export type Rule = z.infer<typeof ruleSchema>;
export const rules: Rule[] = z.array(ruleSchema).parse(rulesJson.rules);

/** A row of the price_offers table. */
export interface MatchedOffer {
  store: string;
  product_key: string;
  product_name: string;
  ingredient_id: string | null;
  match: "matched" | "review";
  note: string | null;
  pack_amount: number;
  pack_unit: "g" | "ml" | "ks";
  loose: boolean;
  price_cents: number | null;
  promo_cents: number | null;
  loyalty_cents: number | null;
  promo_from: string | null;
  promo_to: string | null;
  observed_on: string;
}

const strip = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

export function ruleApplies(rule: Rule, source: string, offer: Pick<RawOffer, "name" | "type" | "category">): boolean {
  const name = strip(offer.name);
  const category = strip(offer.category ?? "");
  return rule.source === source
    && (!rule.types || (offer.type !== null && rule.types.includes(offer.type.trim())))
    && (!rule.include || new RegExp(rule.include).test(name))
    && (!rule.exclude || !new RegExp(rule.exclude).test(name))
    && (!rule.category || new RegExp(rule.category).test(category))
    && (!rule.excludeCategory || !new RegExp(rule.excludeCategory).test(category));
}

/** Converts a shop's pack to the ingredient's unit; null = cannot be done reliably. */
function convertPack(offer: RawOffer, rule: Rule, content: Content): { amount: number; loose: boolean } | null {
  const ingredient = content.ingredientById.get(rule.ingredient)!;
  if (rule.ownPack) return { amount: ingredient.pack.size, loose: false };
  const loose = offer.perWeight && rule.loose === true;
  if (offer.packUnit === ingredient.unit) return { amount: offer.packAmount, loose };
  if (offer.packUnit === "ks") return null;
  const grams = offer.packUnit === "g" ? offer.packAmount : null;
  if (ingredient.unit !== "ks" || grams === null) return null;
  const pieces = grams / ingredient.gramsPerUnit;
  if (loose) return { amount: pieces, loose };
  // A 500 g bag of lemons is about 6 pieces; a fraction of a piece cannot be bought.
  const whole = Math.round(pieces);
  return whole >= 1 && Math.abs(pieces - whole) / whole <= 0.15 ? { amount: whole, loose } : null;
}

/**
 * Every offer ends in one of three states: a certain match, to review, or of no interest to us (left out).
 * The app never uses an uncertain match for a price.
 */
export function matchOffers(source: string, offers: RawOffer[], content: Content, table: Rule[] = rules): MatchedOffer[] {
  return offers.flatMap((offer): MatchedOffer[] => {
    const applicable = table.filter((r) => ruleApplies(r, source, offer));
    if (applicable.length === 0) return [];
    const certain = applicable.filter((r) => r.certain);
    const ingredients = [...new Set(certain.map((r) => r.ingredient))];
    const base = {
      store: offer.store, product_key: offer.productKey, product_name: offer.name, price_cents: offer.priceCents, promo_cents: offer.promoCents,
      loyalty_cents: offer.loyaltyCents, promo_from: offer.promoFrom, promo_to: offer.promoTo, observed_on: offer.observedOn,
    };
    const review = (note: string): MatchedOffer[] => [{
      ...base, ingredient_id: (certain[0] ?? applicable[0]!).ingredient, match: "review", note, pack_amount: offer.packAmount, pack_unit: offer.packUnit, loose: false,
    }];
    if (ingredients.length === 0) return review("uncertain match according to the rule");
    if (ingredients.length > 1) return review(`matches several ingredients: ${ingredients.join(", ")}`);
    if (offer.doubt && !certain[0]!.ownPack) return review(offer.doubt);
    const pack = convertPack(offer, certain[0]!, content);
    if (!pack) return review("the pack cannot be converted to the ingredient's unit");
    return [{ ...base, ingredient_id: ingredients[0]!, match: "matched", note: null, pack_amount: pack.amount, pack_unit: content.ingredientById.get(ingredients[0]!)!.unit, loose: pack.loose }];
  });
}
