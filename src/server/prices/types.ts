import type { Store } from "@/prices/estimate";

/** Produkt, ako ho uvádza obchod, len so zjednotenými jednotkami. */
export interface RawOffer {
  store: Store;
  productKey: string;
  name: string;
  /** Kód druhu z cenyslovensko.sk alebo kategória z lidl.sk. */
  type: string | null;
  category: string | null;
  packAmount: number;
  packUnit: "g" | "ml" | "ks";
  /** Zdroj hovorí, že cena je za váhu, nie za balenie. */
  perWeight: boolean;
  priceCents: number | null;
  promoCents: number | null;
  loyaltyCents: number | null;
  promoFrom: string | null;
  promoTo: string | null;
  observedOn: string;
  /** Údaje si odporujú, ponuka ide na ručnú kontrolu. */
  doubt: string | null;
}

export interface SourceContext {
  /** Stiahne adresu pomaly a slušne; pri blokovaní alebo chybe vyhodí výnimku. */
  get(url: string): Promise<string>;
  today: string;
  log(message: string): void;
}

/** Nový zdroj = jeden súbor s týmto rozhraním a riadok v sources.ts. */
export interface PriceSource {
  id: string;
  /** Čo robiť, keď sa robots.txt nedá prečítať. */
  whenRobotsUnreadable: "stop" | "continue";
  fetchOffers(context: SourceContext): Promise<RawOffer[]>;
}
