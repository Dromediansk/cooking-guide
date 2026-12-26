import "server-only";
import { serverClient } from "@/lib/supabase/server";

/** Suroviny v akcii počas plánu. Keď ceny nefungujú alebo sú vypnuté, plánuje sa bez nich. */
export async function promoIngredients(from: string, to: string): Promise<string[]> {
  try {
    const supabase = await serverClient();
    const { data, error } = await supabase.from("price_offers").select("ingredient_id")
      .not("promo_cents", "is", null).lte("promo_from", to).gte("promo_to", from);
    if (error) throw new Error(error.message);
    return [...new Set(data.flatMap((o) => o.ingredient_id ?? []))].sort();
  } catch (error) {
    console.warn("Akcie sa nepodarilo načítať, plánujem bez nich:", error);
    return [];
  }
}
