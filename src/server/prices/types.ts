import type { Store } from "@/prices/estimate";

/** A product as the shop states it, only with unified units. */
export interface RawOffer {
  store: Store;
  productKey: string;
  name: string;
  /** The type code from cenyslovensko.sk or the category from lidl.sk. */
  type: string | null;
  category: string | null;
  packAmount: number;
  packUnit: "g" | "ml" | "ks";
  /** The source says the price is by weight, not per pack. */
  perWeight: boolean;
  priceCents: number | null;
  promoCents: number | null;
  loyaltyCents: number | null;
  promoFrom: string | null;
  promoTo: string | null;
  observedOn: string;
  /** The data contradicts itself; the offer goes to manual review. */
  doubt: string | null;
}

export interface SourceContext {
  /** Downloads an address slowly and politely; throws when blocked or on an error. */
  get(url: string): Promise<string>;
  today: string;
  log(message: string): void;
}

/** A new source = one file with this interface and a line in sources.ts. */
export interface PriceSource {
  id: string;
  /** What to do when robots.txt cannot be read. */
  whenRobotsUnreadable: "stop" | "continue";
  fetchOffers(context: SourceContext): Promise<RawOffer[]>;
}
