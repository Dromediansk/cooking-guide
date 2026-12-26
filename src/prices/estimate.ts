/** Choosing the price of a shopping item. Pure functions that also run in the browser without a signal. */
export type Store = "lidl" | "fresh";
export const STORE_LABEL: Record<Store, string> = { lidl: "Lidl", fresh: "Fresh" };
export const SOURCE_LABEL: Record<string, string> = {
  "ceny-slovensko": "cenyslovensko.sk", lidl: "lidl.sk", rucna: "zadané ručne",
};
/** An older regular price no longer means anything. */
const MAX_AGE_DAYS = 30;

/** An offer matched to an ingredient; `packAmount` is in the ingredient's unit. */
export interface Offer {
  source: string;
  store: Store;
  productName: string;
  ingredientId: string;
  packAmount: number;
  loose: boolean;
  priceCents: number | null;
  promoCents: number | null;
  loyaltyCents: number | null;
  promoFrom: string | null;
  promoTo: string | null;
  observedOn: string;
}
export interface ManualPrice {
  ingredientId: string;
  store: Store;
  priceCents: number;
  packAmount: number;
  observedOn: string;
}
export interface PriceEstimate {
  cents: number;
  store: Store;
  source: string;
  observedOn: string;
  productName: string | null;
  /** The last day of the promotion, when `cents` is a promotional price. */
  promoUntil: string | null;
  /** The Lidl Plus price, always just an addition. */
  loyaltyCents: number | null;
}

const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
const promoValid = (o: Offer, today: string) => o.promoFrom !== null && o.promoTo !== null && o.promoFrom <= today && today <= o.promoTo;

/** Sold by weight, you pay for the exact amount; otherwise for whole packs. */
function cost(unitCents: number, packAmount: number, loose: boolean, amount: number, wholePacksAmount: number): number {
  return loose
    ? Math.round((unitCents * wholePacksAmount) / packAmount)
    : unitCents * Math.ceil(Math.round((amount / packAmount) * 1e6) / 1e6);
}

/**
 * `amount` is the needed amount, `wholePacksAmount` the amount rounded up to our packs.
 * Does not compare shops: takes the first of the household's shops that has a price.
 */
export function estimatePrice(
  need: { ingredientId: string; amount: number; wholePacksAmount: number },
  offers: readonly Offer[], manual: readonly ManualPrice[], stores: readonly Store[], today: string,
): PriceEstimate | null {
  if (need.amount <= 0) return null;
  const own = manual.find((m) => m.ingredientId === need.ingredientId);
  if (own) {
    return {
      cents: cost(own.priceCents, own.packAmount, false, need.amount, need.wholePacksAmount), store: own.store, source: "rucna",
      observedOn: own.observedOn, productName: null, promoUntil: null, loyaltyCents: null,
    };
  }
  for (const store of stores) {
    let best: PriceEstimate | null = null;
    for (const o of offers) {
      if (o.ingredientId !== need.ingredientId || o.store !== store) continue;
      const promo = promoValid(o, today);
      const regular = o.priceCents !== null && daysBetween(o.observedOn, today) <= MAX_AGE_DAYS ? o.priceCents : null;
      const unit = promo && o.promoCents !== null ? o.promoCents : regular;
      if (unit === null) continue;
      const total = (cents: number) => cost(cents, o.packAmount, o.loose, need.amount, need.wholePacksAmount);
      if (best && best.cents <= total(unit)) continue;
      best = {
        cents: total(unit), store, source: o.source, observedOn: o.observedOn, productName: o.productName,
        promoUntil: promo && o.promoCents !== null ? o.promoTo : null,
        loyaltyCents: promo && o.loyaltyCents !== null && o.loyaltyCents < unit ? total(o.loyaltyCents) : null,
      };
    }
    if (best) return best;
  }
  return null;
}

const euro = new Intl.NumberFormat("sk-SK", { style: "currency", currency: "EUR" });
export const formatEuro = (cents: number) => euro.format(cents / 100);
