import { z } from "zod";
import { bratislavaDate } from "@/domain/dates";
import type { Store } from "@/prices/estimate";
import type { PriceSource, RawOffer } from "./types";
import { normalizePack, packInName, toCents } from "./units";

const API = "https://api.cenyslovensko.sk/api";
const PAGE_SIZE = 150;
const MAX_PAGES = 10;
const STORES: [string, Store][] = [["35793783", "lidl"], ["36183181", "fresh"]];

const nullable = <T extends z.ZodType>(schema: T) => schema.nullish().transform((v) => v ?? null);
const itemSchema = z.object({
  productKey: z.string().min(1),
  reportDate: nullable(z.string()),
  productDetails: z.object({ productType: nullable(z.string()), productName: z.string().min(1), unit: z.string(), packageSize: z.number() }),
  prices: z.array(z.object({
    branchId: z.string(), price: nullable(z.number()), unitPrice: nullable(z.number()), promoPrice: nullable(z.number()),
    promoFrom: nullable(z.string()), promoTo: nullable(z.string()),
  })),
});
type Item = z.infer<typeof itemSchema>;
export const pageSchema = z.object({ count: z.number(), content: z.array(z.unknown()) });

const toDate = (value: string | null) => (value === null ? null : value.length === 10 ? value : bratislavaDate(new Date(value)));

/** The most common price among stores. On a tie the lower one, so that the result does not depend on the order. */
export function mostCommon(prices: Item["prices"]): Item["prices"][number] | null {
  const groups = new Map<string, { sample: Item["prices"][number]; count: number }>();
  for (const p of prices) {
    if (toCents(p.price) === null) continue;
    const key = JSON.stringify([p.price, p.promoPrice, p.promoFrom, p.promoTo]);
    const group = groups.get(key);
    if (group) group.count++; else groups.set(key, { sample: p, count: 1 });
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.sample.price! - b.sample.price!)[0]?.sample ?? null;
}

function doubtAbout(item: Item, pack: NonNullable<ReturnType<typeof normalizePack>>, price: Item["prices"][number]): string | null {
  const named = packInName(item.productDetails.productName);
  if (named && (named.packUnit !== pack.packUnit || Math.abs(named.packAmount / pack.packAmount - 1) > 0.02)) {
    return `the name states a different size (${named.packAmount} ${named.packUnit}) than the data (${pack.packAmount} ${pack.packUnit})`;
  }
  // The unit price is for 1 kg, 1 l or 1 piece.
  const expected = (price.price! / pack.packAmount) * (pack.packUnit === "ks" ? 1 : 1000);
  if (price.unitPrice && Math.abs(price.unitPrice / expected - 1) > 0.1 && price.promoPrice === null) return "the unit price does not match the pack size";
  return null;
}

export function parseItem(raw: unknown, today: string): RawOffer[] | null {
  const parsed = itemSchema.safeParse(raw);
  if (!parsed.success) return null;
  const item = parsed.data;
  const { productName, productType, unit, packageSize } = item.productDetails;
  const pack = normalizePack(packageSize, unit);
  if (!pack) return [];
  return STORES.flatMap(([companyId, store]) => {
    const price = mostCommon(item.prices.filter((p) => p.branchId.endsWith(`_${companyId}`)));
    if (!price) return [];
    const promoCents = toCents(price.promoPrice);
    const observedOn = toDate(item.reportDate) ?? today;
    return [{
      store, productKey: item.productKey, name: productName.trim(), type: productType, category: null, ...pack,
      // Loose goods are reported as 1 kg with no size in the name; the ingredient's rule decides whether they are really sold by weight.
      perWeight: pack.packUnit === "g" && pack.packAmount === 1000 && packInName(productName) === null,
      priceCents: toCents(price.price), promoCents, loyaltyCents: null,
      // A promotion without dates is valid only on the day we saw it.
      promoFrom: promoCents === null ? null : toDate(price.promoFrom) ?? observedOn,
      promoTo: promoCents === null ? null : toDate(price.promoTo) ?? observedOn,
      observedOn, doubt: doubtAbout(item, pack, price),
    }];
  });
}

export const cenySlovensko: PriceSource = {
  id: "ceny-slovensko",
  // The API resets the connection on /robots.txt, see docs/decisions.md.
  whenRobotsUnreadable: "continue",
  async fetchOffers({ get, today, log }) {
    const hierarchy = z.array(z.object({ id: z.coerce.string(), categoryName: z.string() })).parse(JSON.parse(await get(`${API}/product-category/product-menu/hierarchy`)));
    const offers: RawOffer[] = [];
    let seen = 0;
    let invalid = 0;
    for (const { id, categoryName } of hierarchy) {
      let received = 0;
      for (let page = 0; page < MAX_PAGES; page++) {
        const { count, content } = pageSchema.parse(JSON.parse(
          await get(`${API}/product-prices/current-day?categoryId=${encodeURIComponent(id)}&page=${page}&size=${PAGE_SIZE}&orderBy=name&sortOrder=asc`)));
        for (const raw of content) {
          const parsed = parseItem(raw, today);
          if (parsed) offers.push(...parsed); else invalid++;
        }
        received += content.length;
        seen += content.length;
        if (content.length === 0 || received >= count) break;
      }
      log(`${categoryName}: ${received} produktov`);
    }
    // Better old data than new data only half read.
    if (seen === 0 || invalid > seen * 0.2) throw new Error(`the API changed its format (${invalid} of ${seen} unreadable)`);
    return offers;
  },
};
