import { z } from "zod";
import type { PriceSource, RawOffer } from "./types";
import { parsePackText, toCents } from "./units";

const ORIGIN = "https://www.lidl.sk";
const START = `${ORIGIN}/c/jedlo-a-napoje/s10068374`;
const FOOD = /maso|mrazene|ovocie|zelenina|ryby|syry|mliecne|vajcia|snacky|pecivo|chlieb|trvanliv|konzerv|potravin|vegan|vegetar|napoje/;
const MAX_CATEGORIES = 14;

const maybe = <T extends z.ZodType>(schema: T) => schema.nullish().catch(null);
const productSchema = z.object({
  productId: z.union([z.string(), z.number()]).transform(String),
  fullTitle: z.string().min(1),
  price: maybe(z.object({ price: maybe(z.number()), oldPrice: maybe(z.number()), packaging: maybe(z.object({ text: maybe(z.string()) })) })),
  lidlPlus: maybe(z.array(z.object({ price: maybe(z.object({ price: maybe(z.number()), oldPrice: maybe(z.number()), packaging: maybe(z.object({ text: maybe(z.string()) })) })) }))),
  stockAvailability: maybe(z.object({ badgeInfo: maybe(z.object({ badges: maybe(z.array(z.object({ text: maybe(z.string()) }))) })) })),
  keyfacts: maybe(z.object({ wonCategoryPrimary: maybe(z.string()) })),
});

const ENTITIES: Record<string, string> = { quot: '"', amp: "&", lt: "<", gt: ">", apos: "'", nbsp: "\u00a0" };
const unescapeHtml = (text: string) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
  hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITIES[name.toLowerCase()] ?? all);

/** "Iba v predajniach od 21.12. - 03.01." The text has no year, so the one closest to today is used. */
export function parseValidity(text: string, today: string): { from: string; to: string } | null {
  const match = text.match(/(\d{1,2})\.\s?(\d{1,2})\.(?:\d{4})?\s*[-–]\s*(\d{1,2})\.\s?(\d{1,2})\./);
  if (!match) return null;
  const [d1, m1, d2, m2] = match.slice(1).map(Number) as [number, number, number, number];
  const iso = (year: number, month: number, day: number) => {
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
  };
  const year = Number(today.slice(0, 4));
  const distance = (d: string) => Math.abs(Date.parse(d) - Date.parse(today));
  const to = [year - 1, year, year + 1].flatMap((y) => iso(y, m2, d2) ?? []).sort((a, b) => distance(a) - distance(b))[0];
  if (!to) return null;
  const toYear = Number(to.slice(0, 4));
  const from = iso(m1 > m2 ? toYear - 1 : toYear, m1, d1);
  return from && from <= to ? { from, to } : null;
}

/** null = an unreadable product, "skip" = readable, but not food or without a price. */
export function parseProduct(raw: unknown, today: string): RawOffer | "skip" | null {
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return null;
  const p = parsed.data;
  const category = p.keyfacts?.wonCategoryPrimary ?? "";
  if (!category.includes("Potraviny")) return "skip";
  const loyalty = p.lidlPlus?.find((l) => toCents(l.price?.price) !== null)?.price;
  const promoCents = toCents(p.price?.price);
  const loyaltyCents = toCents(loyalty?.price);
  if (promoCents === null && loyaltyCents === null) return "skip";
  const pack = parsePackText(p.price?.packaging?.text ?? loyalty?.packaging?.text ?? "");
  const validity = (p.stockAvailability?.badgeInfo?.badges ?? []).flatMap((b) => parseValidity(b.text ?? "", today) ?? [])[0];
  return {
    store: "lidl", productKey: p.productId, name: p.fullTitle.trim(), type: null, category,
    packAmount: pack?.packAmount ?? 1, packUnit: pack?.packUnit ?? "ks", perWeight: pack?.perWeight ?? false,
    // The price on the page is a time-limited offer; the regular one is struck through.
    priceCents: toCents(p.price?.oldPrice), promoCents, loyaltyCents,
    // Without a stated validity, all we know is that it applies today.
    promoFrom: validity?.from ?? today, promoTo: validity?.to ?? today,
    observedOn: today, doubt: pack ? null : "the pack size cannot be read",
  };
}

export function parsePage(html: string): unknown[] {
  return [...html.matchAll(/data-grid-data="([^"]*)"/g)].flatMap(([, value]) => {
    try {
      const data: unknown = JSON.parse(unescapeHtml(value!));
      return Array.isArray(data) ? data : [data];
    } catch {
      return [null];
    }
  });
}

export const foodCategories = (html: string) =>
  [...new Set([...html.matchAll(/href="(?:https:\/\/www\.lidl\.sk)?(\/h\/([a-z0-9-]+)\/h\d+)"/g)].filter((m) => FOOD.test(m[2]!)).map((m) => m[1]!))].slice(0, MAX_CATEGORIES);

export const lidl: PriceSource = {
  id: "lidl",
  whenRobotsUnreadable: "stop",
  async fetchOffers({ get, today, log }) {
    const start = await get(START);
    const categories = foodCategories(start);
    const offers = new Map<string, RawOffer>();
    let seen = 0;
    let invalid = 0;
    const read = (html: string) => {
      for (const raw of parsePage(html)) {
        seen++;
        const offer = parseProduct(raw, today);
        if (offer === null) invalid++;
        else if (offer !== "skip") offers.set(offer.productKey, offer);
      }
    };
    read(start);
    for (const path of categories) read(await get(ORIGIN + path));
    log(`${categories.length} categories, ${offers.size} food products`);
    if (seen === 0 || invalid > seen * 0.2) throw new Error(`lidl.sk changed its page format (${invalid} of ${seen} unreadable)`);
    return [...offers.values()];
  },
};
